//! Проверки прав участников и отправка сообщений в журнал сервера.

use crate::Data;
use poise::serenity_prelude as serenity;

/// Права участника на сервере (по данным, которые бот держит в памяти).
pub fn permissions(ctx: &serenity::Context, guild: serenity::GuildId, member: &serenity::Member) -> serenity::Permissions {
    #[allow(deprecated)]
    ctx.cache.guild(guild).map(|guild| guild.member_permissions(member)).unwrap_or_else(serenity::Permissions::empty)
}

/// Проверяет права модерации на сервере.
pub fn is_moderator(ctx: &serenity::Context, guild: serenity::GuildId, member: &serenity::Member) -> bool {
    let permissions = permissions(ctx, guild, member);
    !member.user.bot && (permissions.moderate_members() || permissions.administrator())
}

/// Пишет в канал логов сервера (если он выбран). Без пингов.
pub async fn send_log(ctx: &impl serenity::CacheHttp, data: &Data, guild: serenity::GuildId, text: &str) {
    let Ok(Some(channel)) = data.db.log_channel(guild.get()) else { return };
    for part in crate::ai::split_message(text, 1900) {
        let message = serenity::CreateMessage::new().content(part).allowed_mentions(serenity::CreateAllowedMentions::new());
        if let Err(error) = serenity::ChannelId::new(channel).send_message(ctx, message).await {
            eprintln!("Не удалось отправить запись в журнал сервера {guild}: {error}");
            break;
        }
    }
}
