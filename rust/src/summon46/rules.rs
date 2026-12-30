use serde_json::{json, Value};

pub(super) const DAY: i64 = 86_400;
pub(super) const NAMES: [&str; 16] = [
    "Малфоид",
    "Серебряный терновник",
    "Стеллочка",
    "Чёрный череп",
    "Единорог",
    "Лунная галерея",
    "Читальный зал",
    "Дракон",
    "Терновник",
    "Живые чернила",
    "Полуулыбка",
    "Старое серебро",
    "Сумерки",
    "Мастерская",
    "Оникс",
    "Лунная пыль",
];
pub(super) const LINES: [&str; 2] = ["character", "wand"];
pub(super) const SET: [&str; 4] = [
    "Наследница",
    "Закрытая библиотека",
    "Серебряные змеи",
    "Владычица академии",
];

pub(super) fn pet(id: usize) -> Option<&'static str> {
    match id {
        2 => Some("stellochka"),
        3 => Some("onyx"),
        4 => Some("lyudmila"),
        7 => Some("vasily"),
        _ => None,
    }
}

pub(super) fn stars(id: usize) -> u8 {
    match id {
        0..=3 => 5,
        4..=9 => 4,
        _ => 3,
    }
}

#[derive(Default, Debug, Clone, Copy, PartialEq)]
pub(super) struct Line {
    pub five: u16,
    pub four: u16,
    pub guaranteed: bool,
    pub copies: i64,
    pub level: i64,
}

impl Line {
    // All rarity thresholds use integer thousandths, including hard pity.
    fn chances(&self) -> (u16, u16) {
        let five = (6 + 60 * self.five.saturating_sub(72)).min(1000);
        let four = (1000 - five).min(if self.four >= 9 { 1000 } else { 54 });
        (five, four)
    }

    pub fn view(&self, k: usize) -> Value {
        let (five, four) = self.chances();
        let other = if self.guaranteed {
            0.
        } else {
            five as f64 / 2.
        };
        let third = four as f64 / 3.;
        let unit = (1000 - five - four) as f64 / 94.;
        let a = 4 + k * 3;
        let b = 10 + k * 3;
        let odds = [
            (k, five as f64 - other),
            (2, other * 0.7),
            (3, other * 0.3),
            (a, third),
            (a + 1, third),
            (a + 2, third),
            (b, unit * 34.),
            (b + 1, unit * 30.),
            (b + 2, unit * 30.),
        ]
        .map(|(id, weight)| json!({"id":id, "stars":stars(id), "percent":weight/10.}));
        json!({"banner":LINES[k],"five":self.five,"four":self.four,"guaranteed":self.guaranteed,
            "copies":self.copies,"level":self.level,"cost":self.cost(k),"odds":odds})
    }

    // 2,820 is divisible by 20, 3 and 94. Each outcome is sampled without rounding.
    pub fn draw(&mut self, k: usize, roll: u16, ticket: usize) -> usize {
        let (five, four) = self.chances();
        self.five += 1;
        self.four += 1;
        if roll < five {
            self.five = 0;
            self.four = 0;
            let win = self.guaranteed || ticket % 20 < 10;
            self.guaranteed = !win;
            if win {
                k
            } else if ticket % 20 < 17 {
                2
            } else {
                3
            }
        } else if roll < five + four {
            self.four = 0;
            4 + k * 3 + ticket % 3
        } else {
            10 + k * 3
                + match ticket % 94 {
                    0..=33 => 0,
                    34..=63 => 1,
                    _ => 2,
                }
        }
    }

    pub fn cost(&self, k: usize) -> i64 {
        if (1..10).contains(&self.level) {
            self.level * [200_000, 100_000][k]
        } else {
            0
        }
    }

    pub fn add_copy(&mut self) {
        self.copies += 1;
        self.level = self.level.max(1);
    }
}

#[derive(Default, Debug)]
pub(super) struct Player {
    pub lines: [Line; 2],
    pub keys: i64,
    pub last: i64,
    pub elapsed: i64,
    // Preserve fractional coins and sparks, even across collections and rate changes.
    pub coin_units: i64,
    pub spark_units: i64,
    pub batch: i64,
    pub cursor: usize,
    pub skipping: bool,
}

impl Player {
    pub fn rates(&self) -> (i64, i64) {
        let [hero, wand] = self.lines;
        if hero.copies == 0 {
            return (0, 0);
        }
        let bonus = match wand.copies {
            0 => 0,
            1..=4 => 10,
            5 => 20,
            _ => 40,
        } + (wand.level - 1).max(0);
        let coins = (5000 + 1000 * hero.level) * (100 + bonus) / 100;
        let sparks = 2
            + i64::from(hero.level >= 5)
            + i64::from(hero.level == 10)
            + i64::from(wand.copies >= 2)
            + i64::from(wand.copies == 6);
        (coins, sparks)
    }

    pub fn settle(&mut self, now: i64) {
        let dt = (now - self.last).max(0);
        self.last = self.last.max(now);
        if self.lines[0].copies == 0 {
            return;
        }
        let (coins, sparks) = self.rates();
        self.coin_units += coins * dt.min((DAY - self.elapsed).max(0));
        self.spark_units += sparks * dt.min(7 * DAY - self.elapsed);
        self.elapsed = (self.elapsed + dt).min(7 * DAY);
    }

    pub fn due(&self) -> (i64, i64) {
        (self.coin_units / 3600, self.spark_units / DAY)
    }

    pub fn collect(&mut self) -> (i64, i64) {
        let due = self.due();
        if due != (0, 0) {
            self.coin_units %= 3600;
            self.spark_units %= DAY;
            self.elapsed = 0;
        }
        due
    }

    pub fn compensate(&mut self, id: usize, seen: bool) -> (i64, bool) {
        if id < 2 {
            let line = &mut self.lines[id];
            if line.copies == 6 {
                self.keys += 1;
                return (30, true);
            }
            line.add_copy();
            return (if line.copies == 1 { 0 } else { 10 }, false);
        }
        (
            if !seen {
                0
            } else {
                match stars(id) {
                    5 => 10,
                    4 => 4,
                    _ => 1,
                }
            },
            false,
        )
    }
}
