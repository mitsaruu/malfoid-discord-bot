use super::*;
use tokio::sync::mpsc;

#[derive(Debug, Default)]
pub(crate) struct Live {
    pub web: bool,
    pub events: Option<mpsc::Sender<Value>>,
    pub suggestions: Mutex<Option<String>>,
}

#[derive(Default)]
struct StreamAnswer {
    text: String,
    finished: Option<bool>,
    sources: Vec<String>,
    suggestions: Option<String>,
}

fn interrupted() -> AiError {
    AiError::Network("Поток Gemini прервался".into())
}

impl StreamAnswer {
    fn line(&mut self, raw: &[u8]) -> Result<&str, AiError> {
        let Some(payload) = raw.strip_prefix(b"data:") else {
            return Ok("");
        };
        let chunk: Value = serde_json::from_slice(payload).map_err(|_| interrupted())?;
        if chunk.get("error").is_some() {
            return Err(interrupted());
        }
        let c = &chunk["candidates"][0];
        let start = self.text.len();
        if let Some(parts) = c["content"]["parts"].as_array() {
            for part in parts {
                if part["thought"] != true {
                    self.text
                        .push_str(part["text"].as_str().unwrap_or_default());
                }
            }
        }
        let grounding = &c["groundingMetadata"];
        if let Some(html) = grounding["searchEntryPoint"]["renderedContent"].as_str() {
            self.suggestions = Some(html.to_owned());
        }
        if let Some(chunks) = grounding["groundingChunks"].as_array() {
            for item in chunks {
                let Some(url) = item["web"]["uri"].as_str() else {
                    continue;
                };
                if url.starts_with("https://")
                    && !url.contains(['<', '>', '\n', '\r'])
                    && !self.sources.iter().any(|u| u == url)
                {
                    self.sources.push(url.to_owned());
                }
            }
        }
        if let Some(reason) = c["finishReason"].as_str() {
            match reason {
                "STOP" | "MAX_TOKENS" => self.finished = Some(reason == "MAX_TOKENS"),
                _ => return Err(AiError::Other("Генерация остановлена".into())),
            }
        }
        Ok(&self.text[start..])
    }

    fn complete(self, live: &Live) -> Result<Answer, AiError> {
        let cut = self.finished.ok_or_else(interrupted)?;
        let mut text = self.text.trim().to_owned();
        if text.is_empty() {
            return Err(AiError::Other("Нет текста ответа".into()));
        }
        if live.web && self.sources.is_empty() {
            return Err(AiError::Other("search_unavailable".into()));
        }
        if !self.sources.is_empty() {
            text.push_str("\n\n**Источники**");
            for (i, url) in self.sources.iter().enumerate() {
                text.push_str(&format!("\n- [Источник {}](<{url}>)", i + 1));
            }
        }
        *locked(&live.suggestions) = self.suggestions;
        Ok(Answer { text, cut })
    }
}
impl Live {
    pub(super) async fn read(&self, mut res: reqwest::Response) -> Result<Answer, AiError> {
        let mut answer = StreamAnswer::default();
        let mut buf = Vec::new();
        if let Some(tx) = &self.events {
            let _ = tx.send(json!({"reset":true})).await;
        }
        while let Some(chunk) = res.chunk().await.map_err(transport_error)? {
            buf.extend_from_slice(&chunk);
            if buf.len() > 4 * 1024 * 1024 {
                return Err(interrupted());
            }
            while let Some(pos) = buf.iter().position(|&b| b == b'\n') {
                let delta = answer.line(&buf[..pos])?;
                if !delta.is_empty() {
                    if let Some(tx) = &self.events {
                        let _ = tx.send(json!({"delta":delta})).await;
                    }
                }
                buf.drain(..=pos);
            }
        }
        if !buf.is_empty() {
            answer.line(&buf)?;
        }
        answer.complete(self)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn streams_preserve_spaces_hide_thoughts_and_require_finish() {
        let live = Live {
            events: None,
            web: false,
            suggestions: Mutex::default(),
        };
        let mut a = StreamAnswer::default();
        assert_eq!(a.line(br#"data: {"candidates":[{"content":{"parts":[{"thought":true,"text":"hidden"},{"text":"Hello "}]}}]}"#).unwrap(),"Hello ");
        assert!(StreamAnswer::default().complete(&live).is_err());
        a.line(br#"data: {"candidates":[{"content":{"parts":[{"text":"world"}]},"finishReason":"STOP"}]}"#).unwrap();
        assert_eq!(a.complete(&live).unwrap().text, "Hello world");
        assert!(identity_question("Малфоид, какая ты модель?"));
        assert!(!identity_question("Какая модель лучше для кода?"));
    }
}
