//! All interest is kept in fractions of a coin until a payment date.
//! A negative carry offsets rounding up on the preceding installment.
use super::{json, Value, DAY};

pub(super) const WEEK: i64 = 7 * DAY;
pub(super) const UNIT: i64 = 30 * DAY * 10_000;

#[derive(Clone, Debug, Default, PartialEq)]
pub(super) struct Due {
    pub due: i64,
    pub principal: i64,
    pub interest: i64,
    pub penalty: i64,
    pub carry: i64,
}

impl Due {
    pub fn amount(&self) -> i64 {
        self.principal + self.interest
    }

    pub fn view(&self) -> Value {
        json!({"due":self.due,"base":self.principal,"int":self.interest,"n":self.amount()})
    }
}

pub(super) fn rounded(raw: i64) -> i64 {
    (raw + UNIT / 2) / UNIT
}

// Assign extra coins to the earliest dates. Avoid zero installments for small balances.
pub(super) fn split(n: i64, count: i64) -> Vec<i64> {
    let count = count.min(n);
    (0..count)
        .map(|i| n / count + i64::from(i < n % count))
        .collect()
}

pub(super) fn dates(start: i64, parts: &[i64]) -> Vec<Due> {
    parts
        .iter()
        .enumerate()
        .map(|(i, &principal)| Due {
            due: start + (i as i64 + 1) * WEEK,
            principal,
            ..Due::default()
        })
        .collect()
}

// The first installment uses the full outstanding principal, including any arrears.
// A forecast assumes timely payments only from the next future date onwards.
pub(super) fn project(plan: &mut [Due], mut rest: i64, rate: i64, mut last: i64, mut carry: i64) {
    for row in plan {
        if row.due <= last {
            continue;
        }
        carry += rest * rate * (row.due - last);
        row.interest = rounded(carry);
        carry -= row.interest * UNIT;
        row.carry = carry;
        rest -= row.principal;
        last = row.due;
    }
}

pub(super) fn schedule(n: i64, rate: i64, start: i64, count: i64) -> Vec<Due> {
    let mut plan = dates(start, &split(n, count));
    project(&mut plan, n, rate, start, 0);
    plan
}

pub(super) fn limit(cap: i64, rate: i64, count: i64, payment: i64) -> i64 {
    // The first payment is monotone. A later one may exceed it by a coin
    // because of the rolling fractional remainder, so check the entire plan.
    let mut lo = 0;
    let mut hi = cap;
    while lo < hi {
        let n = (lo + hi + 1) / 2;
        if (n + count - 1) / count + rounded(n * rate * WEEK) <= payment {
            lo = n;
        } else {
            hi = n - 1;
        }
    }
    while lo > 0
        && schedule(lo, rate, 0, count)
            .iter()
            .any(|d| d.amount() > payment)
    {
        lo -= 1;
    }
    lo
}
