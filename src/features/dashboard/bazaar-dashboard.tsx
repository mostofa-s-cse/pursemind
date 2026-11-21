import Link from "next/link";
import { getT } from "@/i18n/server";
import { Icon } from "@/components/icon";
import { BrandLogo, isBrand } from "@/components/brand-logo";
import { PrivateAmount } from "@/components/shared/private-amount";
import { BazaarHeroArt } from "@/components/skin/bazaar-hero-art";
import { Ico } from "@/components/skin/bazaar-chrome";
import { categoryLabel } from "@/lib/data/categories";
import { pctChange } from "@/lib/data/dashboard-insights";
import { daysInclusive, formatDate, formatMonthShort, today } from "@/lib/dates";
import { formatAxis, formatMoney, formatNumber, formatPercent } from "@/lib/money";
import type { getDashboard } from "@/lib/data/dashboard";
import type { Category } from "@/types/domain";
import { BazaarTxRow } from "./bazaar-tx-row";

type Data = Awaited<ReturnType<typeof getDashboard>>;

const stickerBg = (c: string) => `linear-gradient(145deg, color-mix(in oklab, ${c} 72%, white), ${c})`;
const ALLOC_COLOR = { bank: "var(--teal)", mobile_wallet: "var(--magenta)", cash: "var(--leaf)", savings: "var(--saffron)" } as const;

/** Smooth-ish polyline for the balance card: x 0..300, y 10..76 (the design's 324x84 box). */
function sparkPoints(values: number[]) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i * 300) / (values.length - 1), 76 - ((v - lo) / span) * 62] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}V80H0z`;
  return { line, area, last: pts[pts.length - 1] };
}

/**
 * The dashboard of the "Sunrise Bazaar" skin, laid out like design/bazaar-v3-glass-lite.html (hero with wallet card,
 * where your money lives, four KPI tiles, spending by category, income vs expenses, budgets, goal, coming up, recent
 * transactions) and filled with the user's real numbers. The Lite dashboard keeps its extra widgets (health score,
 * heatmap, weekday and pace charts, customise); this layout is the design's own set.
 */
export async function BazaarDashboard({
  data,
  categories,
  greeting,
  userName,
}: {
  data: Data;
  categories: Category[];
  greeting: string;
  userName: string;
}) {
  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const money = (n: number) => formatMoney(n, lng);

  const accounts = data.accounts.filter((a) => a.is_active);
  const total = data.totalBalance;
  const series = data.balance30.map((p) => p.value);
  const spark = sparkPoints(series);
  const change = series.length > 1 ? pctChange(series[series.length - 1], series[0]) : null;
  const up = (change ?? 0) >= 0;

  // categories donut + list
  const catById = new Map(categories.map((c) => [c.id, c]));
  const spent = data.expense;
  const topCats = data.expenseByCategory.slice(0, 6).map((r) => {
    const c = r.categoryId ? catById.get(r.categoryId) : undefined;
    return { name: (c && categoryLabel(c, lng)) || t("transactions.uncategorized"), value: r.total, color: c?.color ?? "#12A19A", icon: c?.icon ?? "tag" };
  });
  const maxCat = Math.max(1, ...topCats.map((c) => c.value));
  const shares = topCats.map((c) => (spent > 0 ? (c.value / spent) * 100 : 0));
  const segs = topCats.map((c, i) => {
    const before = shares.slice(0, i).reduce((a, b) => a + b, 0);
    const len = Math.max(shares[i] - 0.9, 0);
    return { color: c.color, a: `${len.toFixed(1)} ${(100 - len).toFixed(1)}`, off: -before - 0.4 };
  });

  // income vs expenses columns (last buckets, up to 6)
  const bars = data.trend.slice(-6).map((p) => ({ label: formatMonthShort(p.bucket, lng), income: p.income, expense: p.expense }));
  const top = Math.max(1, ...bars.flatMap((b) => [b.income, b.expense]));
  const step = Math.pow(10, Math.floor(Math.log10(top)));
  const ceil = Math.ceil(top / step) * step;
  const last = bars[bars.length - 1];

  // budgets (3) and goal (1), upcoming, recent
  const budgets = data.budgets.slice(0, 3);
  const goal = data.goals[0];
  const now = today();
  const upcoming = data.upcoming.slice(0, 4);
  const dueTotal = data.upcoming.filter((u) => u.direction === "out").reduce((s, u) => s + u.amount, 0);

  const kpiDelta = (c: number | null, goodWhen: "up" | "down") => {
    if (c === null) return null;
    const isUp = c >= 0;
    const good = goodWhen === "up" ? isUp : !isUp;
    return { isUp, cls: good ? "amb" : "bad", text: `${formatPercent(Math.abs(c), lng)} ${t("dashboard.vsPrevious")}` };
  };
  const dIncome = kpiDelta(data.compare.income, "up");
  const dExpense = kpiDelta(data.compare.expense, "down");
  const rate = data.insights.savingsRate;

  return (
    <div className="bz-page">
      {/* ===== hero ===== */}
      <section className="hero rz" aria-labelledby="hi">
        <BazaarHeroArt />
        <div className="hero-in">
          <div className="hl">
            <div className="hi">
              <h1 id="hi">
                <span className="gm">{greeting}</span>
                <span className="gn">{greeting}</span>
              </h1>
              <span className="per">
                <Ico id="i-cal" />
                {formatDate(data.range.from, lng)} – {formatDate(data.range.to, lng)}
              </span>
              <div className="bal">
                <div className="bal-r">
                  <span>{t("dashboard.totalBalance")}</span>
                </div>
                <p className="bal-n">
                  <PrivateAmount>{money(total)}</PrivateAmount>
                </p>
              </div>
            </div>
            {spark && (
              <div className="spark">
                <div className="sp-h">
                  {change !== null && (
                    <span className={`pill ${up ? "up" : "down"}`}>
                      <Ico id={up ? "i-up" : "i-down"} />
                      {up ? "+" : "−"}
                      {formatPercent(Math.abs(change), lng)}
                    </span>
                  )}
                  {t("dashboard.balanceTrend")}
                </div>
                <svg className="sp" viewBox="-6 -2 324 84" role="img" aria-label={t("dashboard.balanceTrend")}>
                  <path className="ar" d={spark.area} fill="url(#spf)" />
                  <polyline className="ln" pathLength={100} fill="none" stroke="#0B5D5B" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" points={spark.line} />
                  <circle className="pr" cx={spark.last[0]} cy={spark.last[1]} r={5} fill="none" stroke="#C81F67" strokeWidth={2} />
                  <circle className="pt" cx={spark.last[0]} cy={spark.last[1]} r={5} fill="#C81F67" stroke="#fff" strokeWidth={2} />
                </svg>
              </div>
            )}
          </div>
          <div className="hr">
            <div className="cd2" aria-hidden="true" />
            <div className="cd">
              <svg className="al" aria-hidden="true">
                <use href="#alpona" />
              </svg>
              <div className="cd-t">
                <span className="cd-brand">
                  <svg aria-hidden="true">
                    <use href="#logo" />
                  </svg>
                  PurseMind
                </span>
                <Ico id="i-contactless" style={{ width: 28, height: 28, color: "#fff" }} />
              </div>
              <svg width="46" height="35" viewBox="0 0 44 34" style={{ position: "relative", zIndex: 1 }} aria-hidden="true">
                <rect width="44" height="34" rx="7" fill="#FFD36B" />
                <path d="M0 12h44M0 22h44M16 0v34M28 0v34" stroke="#B87708" strokeWidth="1.5" fill="none" />
                <rect x="14" y="9" width="16" height="16" rx="4" fill="#FFB627" stroke="#B87708" strokeWidth="1.5" />
              </svg>
              <div className="cd-n">
                <PrivateAmount>{money(total)}</PrivateAmount>
              </div>
              <div className="cd-b">
                <span>
                  <small>{t("dashboard.cardHolder")}</small>
                  {userName}
                </span>
                <span>
                  <small>{t("dashboard.cardAccounts")}</small>
                  {formatNumber(accounts.length, lng, 0)}
                </span>
              </div>
              <span className="sheen" />
            </div>
          </div>
        </div>
      </section>

      {/* ===== tickets ===== */}
      <ul className="tickets" aria-label={t("dashboard.insights.title")}>
        <li className="tkw rz" style={{ ["--i" as string]: 2 }}>
          <div className="tk">
            <span className="tk-s" style={{ ["--c" as string]: "#FFD36B" }}>
              <Ico id="i-sun" style={{ width: 30, height: 30 }} />
            </span>
            <div className="tk-b">
              <span>{t("dashboard.insights.avgDaily")}</span>
              <strong>{money(data.insights.avgDailySpend)}</strong>
            </div>
          </div>
        </li>
        <li className="tkw rz" style={{ ["--i" as string]: 3 }}>
          <div className="tk">
            <span className="tk-s" style={{ ["--c" as string]: "#FF8F6B" }}>
              <Ico id="i-cal" style={{ width: 30, height: 30 }} />
            </span>
            <div className="tk-b">
              <span>{t("dashboard.insights.topDay")}</span>
              <strong>{data.insights.topDay ? formatDate(data.insights.topDay.date, lng, "short") : "—"}</strong>
            </div>
          </div>
        </li>
        <li className="tkw rz" style={{ ["--i" as string]: 4 }}>
          <div className="tk">
            <span className="tk-s" style={{ ["--c" as string]: "#12A19A", color: "#fff", ["--duo" as string]: "rgba(255,255,255,.3)" }}>
              <Ico id="i-spark" style={{ width: 30, height: 30 }} />
            </span>
            <div className="tk-b">
              <span>{t("dashboard.forecast.label")}</span>
              <strong>{money(data.forecast.projected)}</strong>
            </div>
          </div>
        </li>
      </ul>

      {/* ===== accounts ===== */}
      <section className="card rz" style={{ ["--i" as string]: 5 }} aria-labelledby="h-acc">
        <div className="ch">
          <div>
            <h2 id="h-acc">{t("dashboard.acrossAccounts")}</h2>
            <p>
              {t("dashboard.accountsCount", { count: accounts.length, formatted: formatNumber(accounts.length, lng, 0) })}, {money(total)}
            </p>
          </div>
          <Link className="lnk" href="/accounts">
            {t("dashboard.manage")}
          </Link>
        </div>
        {data.allocation.length > 0 && (
          <div className="alloc" role="img" aria-label={t("dashboard.allocation")}>
            {data.allocation.map((a) => (
              <i key={a.key} style={{ flex: Math.max(a.percent, 1), background: ALLOC_COLOR[a.key], color: a.key === "bank" || a.key === "mobile_wallet" ? "#fff" : undefined }}>
                {a.percent >= 10 ? `${formatNumber(a.percent, lng, 0)}%` : ""}
              </i>
            ))}
          </div>
        )}
        <ul className="acc-g">
          {accounts.map((a) => {
            const share = total > 0 ? (a.current_balance / total) * 100 : 0;
            return (
              <li key={a.id} className="acc" style={{ ["--tint" as string]: `color-mix(in oklab, ${a.color} 22%, transparent)` }}>
                <Link href={`/accounts/${a.id}`} className="acc-link">
                  <div className="acc-t">
                    <span className="mk">
                      {isBrand(a.provider) ? (
                        <BrandLogo brand={a.provider} alt="" className="size-full !rounded-none !ring-0" />
                      ) : (
                        <span style={{ background: a.color, color: "#fff", display: "grid", placeItems: "center", width: "100%", height: "100%" }}>
                          <Icon name={a.icon} className="ic" />
                        </span>
                      )}
                    </span>
                    <div>
                      <b>{a.name}</b>
                      <span>{t(`accounts.types.${a.type}`)}</span>
                    </div>
                  </div>
                  <div className="acc-v">
                    <span>
                      <PrivateAmount>{money(a.current_balance)}</PrivateAmount>
                    </span>
                    <em>{formatNumber(Math.max(share, 0), lng, 0)}%</em>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ===== KPIs ===== */}
      <section aria-labelledby="h-kpi">
        <h2 className="sr" id="h-kpi">
          {t("dashboard.insights.title")}
        </h2>
        <div className="kpis">
          <article className="kpi k-sun rz" style={{ ["--i" as string]: 6 }}>
            <div className="kpi-h">
              <span className="stk sm t-saffron">
                <Ico id="i-note" />
              </span>
            </div>
            <h3>{t("dashboard.income")}</h3>
            <p className="kpi-n">
              <PrivateAmount>{money(data.income)}</PrivateAmount>
            </p>
            {dIncome && (
              <p className={`dl ${dIncome.cls}`}>
                <Ico id={dIncome.isUp ? "i-up" : "i-down"} />
                {dIncome.text}
              </p>
            )}
          </article>
          <article className="kpi k-cor rz" style={{ ["--i" as string]: 7 }}>
            <div className="kpi-h">
              <span className="stk sm t-coral">
                <Ico id="i-bag" />
              </span>
            </div>
            <h3>{t("dashboard.expenses")}</h3>
            <p className="kpi-n">
              <PrivateAmount>{money(data.expense)}</PrivateAmount>
            </p>
            {dExpense && (
              <p className={`dl ${dExpense.cls}`}>
                <Ico id={dExpense.isUp ? "i-up" : "i-down"} />
                {dExpense.text}
              </p>
            )}
          </article>
          <article className="kpi k-net rz" style={{ ["--i" as string]: 8 }}>
            <div className="kpi-h">
              <span className="stk sm t-saffron">
                <Ico id="i-jar" />
              </span>
            </div>
            <h3>{t("dashboard.net")}</h3>
            <p className="kpi-n">
              <PrivateAmount>{money(data.net)}</PrivateAmount>
            </p>
            <p className="dl lt">{t("dashboard.netHint")}</p>
          </article>
          <article className="kpi k-sav rz" style={{ ["--i" as string]: 9 }}>
            <div className="kpi-h">
              <span className="stk sm t-saffron">
                <Ico id="i-target" />
              </span>
              {rate !== null && (
                <svg className="ring" viewBox="0 0 48 48" aria-hidden="true">
                  <circle cx="24" cy="24" r="19" stroke="rgba(255,255,255,.28)" />
                  <circle className="pg" cx="24" cy="24" r="19" pathLength={100} style={{ strokeDasharray: `${Math.max(0, Math.min(100, rate))} ${100 - Math.max(0, Math.min(100, rate))}` }} />
                </svg>
              )}
            </div>
            <h3>{t("dashboard.insights.savingsRate")}</h3>
            <p className="kpi-n">{rate === null ? "—" : `${formatNumber(rate, lng, 0)}%`}</p>
            <p className="dl lt">{t("dashboard.insights.savingsRateHint")}</p>
          </article>
        </div>
      </section>

      {/* ===== spending by category, income vs expenses ===== */}
      <div className="grid r2">
        <section className="card rz" style={{ ["--i" as string]: 10 }} aria-labelledby="h-sp">
          <div className="ch">
            <div>
              <h2 id="h-sp">{t("dashboard.expenseCategories")}</h2>
              <p>
                {formatDate(data.range.from, lng)} – {formatDate(data.range.to, lng)}
              </p>
            </div>
            <Link className="lnk" href="/reports">
              {tc("actions.viewAll")}
            </Link>
          </div>
          {topCats.length === 0 ? (
            <p className="note">{t("dashboard.noExpenses")}</p>
          ) : (
            <div className="sp-w">
              <div className="dn donut">
                <svg viewBox="0 0 42 42" aria-hidden="true">
                  {segs.map((s, i) => (
                    <circle key={i} className="s" cx="21" cy="21" r="15.9155" stroke={s.color} style={{ ["--a" as string]: s.a, strokeDashoffset: s.off }} />
                  ))}
                </svg>
                <div className="dn-c">
                  <span>{tc("kind.expense")}</span>
                  <strong>
                    <PrivateAmount>{money(spent)}</PrivateAmount>
                  </strong>
                </div>
              </div>
              <ul className="cats">
                {topCats.map((c) => (
                  <li key={c.name} className="cat">
                    <span className="stk sm" style={{ background: stickerBg(c.color), color: "#fff" }}>
                      <Icon name={c.icon} className="ic" />
                    </span>
                    <div className="cat-n">
                      <b>{c.name}</b>
                      <div className="bar-t">
                        <i style={{ ["--w" as string]: `${Math.max((c.value / maxCat) * 100, 4)}%`, ["--c" as string]: c.color }} />
                      </div>
                    </div>
                    <div className="cat-v">
                      <PrivateAmount>{money(c.value)}</PrivateAmount>
                      <small>{formatNumber(spent > 0 ? (c.value / spent) * 100 : 0, lng, 0)}%</small>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card rz" style={{ ["--i" as string]: 11 }} aria-labelledby="h-ie">
          <div className="ch">
            <div>
              <h2 id="h-ie">{t("dashboard.cashflow")}</h2>
              <p>{t("dashboard.last6Months")}</p>
            </div>
          </div>
          <div className="lg">
            <span>
              <i style={{ background: "var(--teal)" }} />
              {tc("kind.income")}
            </span>
            <span>
              <i style={{ background: "var(--coral)" }} />
              {tc("kind.expense")}
            </span>
          </div>
          {bars.length === 0 ? (
            <p className="note">{t("dashboard.noExpenses")}</p>
          ) : (
            <figure style={{ margin: 0 }}>
              <div className="plot" aria-hidden="true" style={{ ["--n" as string]: bars.length }}>
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="yl" style={{ top: `${(i * 100) / 3}%` }}>
                    {formatAxis(ceil - (ceil * i) / 3, lng)}
                  </span>
                ))}
                <ul className="cols" style={{ gridTemplateColumns: `repeat(${bars.length}, 1fr)` }}>
                  {bars.map((b, i) => (
                    <li key={b.label + i} className={i === bars.length - 1 ? "now" : undefined} data-tip={`${b.label}: ${money(b.income)} / ${money(b.expense)}`}>
                      <b style={{ ["--h" as string]: `${(b.income / ceil) * 100}%` }} />
                      <b style={{ ["--h" as string]: `${(b.expense / ceil) * 100}%` }} />
                      <span className="m">{b.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {last && (
                <figcaption className="nov">
                  <b>{last.label}:</b> {tc("kind.income")} {money(last.income)}, {tc("kind.expense")} {money(last.expense)}.
                </figcaption>
              )}
              <table className="sr">
                <caption>{t("dashboard.cashflow")}</caption>
                <tbody>
                  <tr>
                    <th>{t("dashboard.period")}</th>
                    <th>{tc("kind.income")}</th>
                    <th>{tc("kind.expense")}</th>
                  </tr>
                  {bars.map((b, i) => (
                    <tr key={b.label + i}>
                      <td>{b.label}</td>
                      <td>{money(b.income)}</td>
                      <td>{money(b.expense)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </figure>
          )}
        </section>
      </div>

      {/* ===== budgets, goal, coming up ===== */}
      <div className="grid r3">
        <section className="card rz" style={{ ["--i" as string]: 12 }} aria-labelledby="h-bud">
          <div className="ch">
            <div>
              <h2 id="h-bud">{t("dashboard.monthlyBudget")}</h2>
              <p>{t("budgets.used")}</p>
            </div>
            <Link className="lnk" href="/budgets">
              {t("dashboard.manage")}
            </Link>
          </div>
          {budgets.length === 0 ? (
            <p className="note">{t("dashboard.noBudget")}</p>
          ) : (
            <ul className="buds">
              {budgets.map((u) => {
                const name = categoryLabel(u.category, lng) || t("transactions.uncategorized");
                const pct = Math.round(u.percent);
                const g = u.status === "exceeded" ? "g-over" : u.status === "warning" ? "g-warn" : "g-ok";
                return (
                  <li key={u.budget.id}>
                    <div className="bud-h">
                      <span className="stk sm" style={{ background: stickerBg(u.category?.color ?? "#12A19A"), color: "#fff" }}>
                        <Icon name={u.category?.icon ?? "tag"} className="ic" />
                      </span>
                      <div>
                        <b>{name}</b>
                        <span className="am">
                          <PrivateAmount>{money(u.spent)}</PrivateAmount> / <PrivateAmount>{money(u.budget.amount)}</PrivateAmount>
                        </span>
                      </div>
                    </div>
                    <div className={`mt ${g}`} role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(pct, 100)}>
                      <i style={{ ["--w" as string]: `${Math.min(pct, 100)}%` }} />
                    </div>
                    <span className={`tag ${u.status === "exceeded" ? "over" : u.status === "warning" ? "warn" : "ok"}`}>
                      {formatNumber(pct, lng, 0)}%, {t(`budgets.status.${u.status}`)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card rz" style={{ ["--i" as string]: 13 }} aria-labelledby="h-goal">
          <div className="ch">
            <div>
              <h2 id="h-goal">{t("dashboard.savingsProgress")}</h2>
              <p>{t("dashboard.savingsHint")}</p>
            </div>
            <Link className="lnk" href="/goals">
              {tc("actions.viewAll")}
            </Link>
          </div>
          {goal ? (
            <div className="goal">
              <svg className="gw" viewBox="0 0 150 150" role="img" aria-label={`${goal.name}: ${formatNumber(Math.round(goal.percent), lng, 0)}%`}>
                <defs>
                  <clipPath id="gcl">
                    <circle cx="75" cy="75" r="62" />
                  </clipPath>
                </defs>
                <circle className="rg tr" cx="75" cy="75" r="70" />
                <circle className="rg pg" cx="75" cy="75" r="70" style={{ strokeDasharray: `${(Math.min(goal.percent, 100) / 100) * 439.8} 439.8` }} />
                <g clipPath="url(#gcl)">
                  <rect width="150" height="150" fill="url(#gsk)" />
                  <circle cx="108" cy="38" r="13" fill="#FF6B4A" />
                  <g className="water" style={{ ["--lvl" as string]: `${150 - (Math.min(goal.percent, 100) / 100) * 125}px` }}>
                    <g className="wv w2">
                      <path d="M-80 4q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0V200H-80z" fill="#12A19A" opacity=".7" transform="translate(0 -4)" />
                    </g>
                    <g className="wv">
                      <path d="M-80 8q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0V200H-80z" fill="url(#gw1)" />
                    </g>
                  </g>
                </g>
                <text x="75" y="88" textAnchor="middle" style={{ fontFamily: "var(--disp)" }} fontWeight="800" fontSize="32" fill="#fff">
                  {formatNumber(Math.round(goal.percent), lng, 0)}%
                </text>
              </svg>
              <div>
                <h3>{goal.name}</h3>
                {goal.target_date && <p>{formatDate(goal.target_date, lng)}</p>}
                <p className="big">
                  <PrivateAmount>{money(goal.current_amount)}</PrivateAmount> <small>/ {money(goal.target_amount)}</small>
                </p>
                {goal.perMonth ? <span className="tag ok">{t("goals.perMonth")}: {money(goal.perMonth)}</span> : null}
              </div>
            </div>
          ) : (
            <p className="note">{t("dashboard.noGoals")}</p>
          )}
        </section>

        <section className="card rz" style={{ ["--i" as string]: 14 }} aria-labelledby="h-up">
          <div className="ch">
            <div>
              <h2 id="h-up">{t("dashboard.upcoming.title")}</h2>
            </div>
          </div>
          {upcoming.length === 0 ? (
            <p className="note">{t("dashboard.upcoming.empty")}</p>
          ) : (
            <>
              <ul className="ups">
                {upcoming.map((u) => {
                  const days = u.date === now ? 0 : u.date < now ? -daysInclusive(u.date, now) + 1 : daysInclusive(now, u.date) - 1;
                  const when = days < 0 ? t("dashboard.upcoming.overdue") : days === 0 ? t("dashboard.upcoming.today") : days === 1 ? t("dashboard.upcoming.tomorrow") : t("dashboard.upcoming.inDays", { n: formatNumber(days, lng, 0) });
                  const d = new Date(`${u.date}T00:00:00`);
                  return (
                    <li key={u.id} className="up">
                      <div className="cal">
                        <span>{new Intl.DateTimeFormat(lng === "bn" ? "bn-BD" : "en-GB", { month: "short" }).format(d).toUpperCase()}</span>
                        <b>{formatNumber(d.getDate(), lng, 0)}</b>
                      </div>
                      <div className="up-n">
                        <b>{u.title}</b>
                        <span className={`tag ${days < 0 ? "over" : days <= 3 ? "warn" : "ok"}`}>{when}</span>
                      </div>
                      <span className="up-v">{money(u.amount)}</span>
                    </li>
                  );
                })}
              </ul>
              {dueTotal > 0 && (
                <p className="note">
                  {t("dashboard.upcoming.total")}: <b>{money(dueTotal)}</b>
                </p>
              )}
            </>
          )}
        </section>
      </div>

      {/* ===== recent transactions ===== */}
      <section className="card tx rz" style={{ ["--i" as string]: 15 }} aria-labelledby="h-tx">
        <div className="ch">
          <div>
            <h2 id="h-tx">{t("dashboard.recent")}</h2>
          </div>
          <Link className="lnk" href="/transactions">
            {tc("actions.viewAll")}
          </Link>
        </div>
        {data.recent.length === 0 ? (
          <p className="note">{t("transactions.empty")}</p>
        ) : (
          <ul className="trs">
            {data.recent.map((tx) => (
              <BazaarTxRow key={tx.id} tx={tx} locale={lng} labels={{ transfer: tc("kind.transfer"), adjustment: tc("kind.adjustment"), fallback: t("transactions.untitled") }} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
