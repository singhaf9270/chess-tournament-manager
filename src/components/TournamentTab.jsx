import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  GitBranch,
  Lightbulb,
  Play,
  RefreshCw,
  Settings2,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  getRecommendedByePoints,
  getRecommendedRounds,
  getRecommendedTopN,
} from '../utils/pairing';
import { formatScore, toFa } from '../utils/persian';
import { TIEBREAK_DESCRIPTIONS, TIEBREAK_LABELS } from '../utils/tiebreaks';
import HelpTip from './HelpTip';

const SYSTEMS = [
  {
    id: 'swiss',
    title: 'سیستم سوئیسی (هلندی FIDE)',
    desc: 'بهترین گزینه برای مسابقات دانش‌آموزی؛ بدون حذف بازیکن، تعادل رنگ مهره و بدون تکرار حریف.',
    help: 'در سیستم سوئیسی هیچ‌کس حذف نمی‌شود! در هر دور بازیکنان با هم‌امتیازهای خود بازی می‌کنند. این سیستم استاندارد جهانی برای مسابقات بالای ۸ نفر است و معمولاً در ۵ تا ۷ دور قهرمان و رتبه‌های اول تا سوم را دقیق مشخص می‌کند.',
    icon: Sliders,
  },
  {
    id: 'round-robin',
    title: 'سیستم دوره‌ای (جدول برگر)',
    desc: 'هر بازیکن با تمام شرکت‌کنندگان دیگر یک‌بار مسابقه می‌دهد؛ مناسب گروه‌های ۴ تا ۱۰ نفره.',
    help: 'در سیستم دوره‌ای (با الگوریتم رسمی جدول برگر فیده)، همه بازیکنان دقیقاً یک‌بار با یکدیگر بازی می‌کنند و تعادل مهره سفید و سیاه کاملاً رعایت می‌شود. برای ۴ تا ۸ نفر عادلانه‌ترین روش است.',
    icon: RefreshCw,
  },
  {
    id: 'knockout',
    title: 'سیستم حذفی (تک‌حذفی)',
    desc: 'بازنده حذف و برنده به مرحله بعد صعود می‌کند؛ همراه با نمودار درختی (Bracket) زنده و قابل چاپ.',
    help: 'در سیستم حذفی هر بازی باید یک برنده داشته باشد (تساوی مجاز نیست و باید بازی تکمیلی یا آرماگدون انجام شود). برنده به دور بعد می‌رود تا قهرمان در فینال مشخص شود.',
    icon: GitBranch,
  },
];

export default function TournamentTab({
  tournament,
  players,
  rounds,
  onUpdateTournament,
  onGenerateNextRound,
  onDeleteLastRound,
  onClearRounds,
  requestConfirm,
  notify,
}) {
  const recommendedRounds = getRecommendedRounds(players.length, tournament.system);
  const recommendedTopN = getRecommendedTopN(players.length);
  const recommendedBye = getRecommendedByePoints(tournament.system);
  const canGenerate = players.length >= 2;

  const reachedTargetRounds =
    rounds.length > 0 && (rounds.length >= tournament.totalRounds || rounds.length >= recommendedRounds);
  const swissTooManyRounds =
    tournament.system === 'swiss' && players.length >= 2 && tournament.totalRounds > players.length - 1;

  const moveTiebreak = (index, direction) => {
    const arr = [...tournament.tiebreakOrder];
    const target = index + direction;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    onUpdateTournament({ tiebreakOrder: arr });
  };

  const applyAllRecommendations = () => {
    onUpdateTournament({
      totalRounds: recommendedRounds,
      topN: recommendedTopN.count,
      byePoints: recommendedBye.value,
    });
    notify?.('تنظیمات پیشنهادی (تعداد دور، نفرات برتر و امتیاز استراحت) اعمال شد.', 'success');
  };

  return (
    <>
      {/* Smart Recommendations Card */}
      {players.length >= 2 && (
        <div className="notice-banner info">
          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lightbulb size={19} color="#667eea" />
                <strong style={{ fontSize: '0.94rem' }}>
                  پیشنهاد هوشمند برای {toFa(players.length)} شرکت‌کننده ({tournament.system === 'swiss' ? 'سوئیسی' : tournament.system === 'round-robin' ? 'دوره‌ای' : 'حذفی'})
                </strong>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={applyAllRecommendations}>
                <CheckCircle2 size={14} />
                اعمال خودکار پیشنهادها
              </button>
            </div>

            <div className="rec-pills-grid">
              <div className="rec-pill-card">
                <strong>تعداد دور پیشنهادی: {toFa(recommendedRounds)} دور</strong>
                <div style={{ color: 'var(--text-muted)', marginTop: 3 }}>
                  {tournament.system === 'swiss'
                    ? players.length <= 7
                      ? 'برای زیر ۸ نفر، سیستم دوره‌ای عادلانه‌تر از سوئیسی است.'
                      : 'فرمول استاندارد مدارس (تفکیک دقیق نفرات اول تا سوم بدون تکرار حریف).'
                    : tournament.system === 'round-robin'
                    ? 'دقیقاً به اندازه یک دور کامل بازی همه با همه.'
                    : 'دقیقاً به اندازه مراحل حذفی تا مشخص شدن قهرمان در فینال.'}
                </div>
              </div>

              <div className="rec-pill-card">
                <strong>نفرات برتر پیشنهادی: {toFa(recommendedTopN.count)} نفر</strong>
                <div style={{ color: 'var(--text-muted)', marginTop: 3 }}>{recommendedTopN.note}</div>
              </div>

              <div className="rec-pill-card">
                <strong>امتیاز استراحت پیشنهادی: {formatScore(recommendedBye.value)} امتیاز</strong>
                <div style={{ color: 'var(--text-muted)', marginTop: 3 }}>{recommendedBye.note}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reached Recommended/Target Rounds Notice */}
      {reachedTargetRounds && (
        <div className="notice-banner success">
          <div className="notice-content">
            <CheckCircle2 size={20} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div className="notice-title">
                تذکر: به سقف دورهای تعیین‌شده / پیشنهادی ({toFa(Math.min(tournament.totalRounds, recommendedRounds))} دور) رسیده‌اید!
              </div>
              <div>
                اکنون می‌توانید پس از تکمیل نتایج دور {toFa(rounds.length)}، مسابقه را خاتمه دهید و در تب «رده‌بندی» جدول نهایی، پوستر نفرات برتر و لوح تقدیر را چاپ کنید.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Basic Tournament Settings */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Settings2 size={19} color="#667eea" />
            مشخصات و تنظیمات مسابقه
          </h2>
          <span className="chip primary">
            {toFa(players.length)} بازیکن • {toFa(rounds.length)} دور اجرا شده
          </span>
        </div>

        <div className="form-grid">
          <div className="field">
            <label>عنوان مسابقه</label>
            <input
              className="input"
              value={tournament.name}
              onChange={(e) => onUpdateTournament({ name: e.target.value })}
              placeholder="مثلاً: مسابقات شطرنج جام فجر مدرسه"
            />
          </div>
          <div className="field">
            <label>نام مدرسه / نهاد برگزارکننده</label>
            <input
              className="input"
              value={tournament.organizer || ''}
              onChange={(e) => onUpdateTournament({ organizer: e.target.value })}
              placeholder="مثلاً: دبیرستان رازی"
            />
          </div>
          <div className="field">
            <label>
              <Calendar size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
              تاریخ برگزاری
            </label>
            <input
              className="input"
              value={tournament.date}
              onChange={(e) => onUpdateTournament({ date: e.target.value })}
              placeholder="۱۴۰۵/۰۹/۲۴"
            />
          </div>
          <div className="field">
            <label className="label-with-help">
              تعداد کل دورها (پیشنهادی: {toFa(recommendedRounds)})
              <HelpTip
                title="تعداد دورهای مسابقه چقدر باشد؟"
                text="در سیستم سوئیسی استاندارد مدارس:\n• ۹ تا ۱۶ نفر: ۵ دور\n• ۱۷ تا ۳۲ نفر: ۵ یا ۶ دور\n• ۳۳ تا ۶۴ نفر: ۶ یا ۷ دور\n\nتعداد دور نباید بیشتر از تعداد بازیکنان منهای ۱ باشد وگرنه حریفان تکراری پیش می‌آید."
              />
            </label>
            <div className="helper-row">
              <input
                type="number"
                min={1}
                max={25}
                className="input"
                value={tournament.totalRounds}
                onChange={(e) =>
                  onUpdateTournament({ totalRounds: Math.max(1, Number(e.target.value) || 1) })
                }
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onUpdateTournament({ totalRounds: recommendedRounds })}
              >
                پیشنهادی ({toFa(recommendedRounds)})
              </button>
            </div>
            {swissTooManyRounds && (
              <span style={{ fontSize: '0.77rem', color: '#d97706', display: 'flex', alignItems: 'center', gap: 4 }}>
                <AlertTriangle size={13} />
                تعداد دور از حداکثر مجاز بدون تکرار ({toFa(players.length - 1)} دور) بیشتر است!
              </span>
            )}
          </div>

          <div className="field">
            <label className="label-with-help">
              تعداد نفرات برتر (پیشنهادی: {toFa(recommendedTopN.count)})
              <HelpTip
                title="تعداد نفرات برتر (Top-N)"
                text="تعداد بازیکنانی که در جدول رده‌بندی هایلایت می‌شوند و برای آن‌ها پوستر نفرات برتر و لوح تقدیر چاپ می‌شود.\n• تا ۱۶ نفر: ۳ نفر اول\n• ۱۷ تا ۳۲ نفر: ۵ نفر اول\n• بالای ۳۲ نفر: ۵ تا ۸ نفر"
              />
            </label>
            <div className="helper-row">
              <input
                type="number"
                min={1}
                max={50}
                className="input"
                value={tournament.topN}
                onChange={(e) => onUpdateTournament({ topN: Math.max(1, Number(e.target.value) || 3) })}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onUpdateTournament({ topN: recommendedTopN.count })}
              >
                پیشنهادی ({toFa(recommendedTopN.count)})
              </button>
            </div>
          </div>

          <div className="field">
            <label className="label-with-help">
              امتیاز استراحت (Bye)
              <HelpTip
                title="استراحت (Bye) و امتیاز آن چیست؟"
                text="وقتی تعداد شرکت‌کنندگان فرد باشد (مثلاً ۹ نفر)، در هر دور یک نفر حریف ندارد و «استراحت» می‌خورد. برنامه به‌صورت هوشمند استراحت را به کم‌امتیازترین بازیکنی می‌دهد که قبلاً استراحت نگرفته است.\n\n• ۱ امتیاز کامل: پیشنهاد استاندارد مسابقات مدارس (عادلانه برای استراحت اجباری).\n• نیم‌امتیاز (½): مخصوص مسابقات رسمی که بازیکن خودش درخواست استراحت کرده باشد.\n• در سیستم حذفی استراحت همیشه با صعود کامل (۱ امتیاز) حساب می‌شود."
              />
            </label>
            <select
              className="select"
              value={String(tournament.system === 'knockout' ? 1 : tournament.byePoints)}
              disabled={tournament.system === 'knockout'}
              onChange={(e) => onUpdateTournament({ byePoints: Number(e.target.value) })}
            >
              <option value="1">امتیاز کامل (۱ امتیاز) — پیشنهادی مدرسه</option>
              <option value="0.5">نیم‌امتیاز (½ امتیاز) — استراحت درخواستی</option>
            </select>
            {tournament.system === 'knockout' && (
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                در سیستم حذفی استراحت به‌صورت خودکار صعود کامل (۱ امتیاز) دارد.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Pairing System Selection */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Shield size={19} color="#667eea" />
            انتخاب سیستم قرعه‌کشی
          </h2>
          {rounds.length > 0 && (
            <span className="chip gold">برای تغییر سیستم، ابتدا دورهای فعلی را پاک کنید</span>
          )}
        </div>

        <div className="system-grid">
          {SYSTEMS.map((sys) => {
            const Icon = sys.icon;
            const selected = tournament.system === sys.id;
            return (
              <div
                key={sys.id}
                role="button"
                tabIndex={rounds.length > 0 && !selected ? -1 : 0}
                className={`system-card ${selected ? 'selected' : ''}`}
                style={{
                  cursor: rounds.length > 0 && !selected ? 'not-allowed' : 'pointer',
                  opacity: rounds.length > 0 && !selected ? 0.55 : 1,
                }}
                onClick={() => {
                  if (rounds.length > 0 && !selected) return;
                  const rec = getRecommendedRounds(players.length, sys.id);
                  const recBye = getRecommendedByePoints(sys.id);
                  onUpdateTournament({
                    system: sys.id,
                    totalRounds: rec,
                    byePoints: sys.id === 'knockout' ? 1 : recBye.value,
                  });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (rounds.length > 0 && !selected) return;
                    const rec = getRecommendedRounds(players.length, sys.id);
                    onUpdateTournament({ system: sys.id, totalRounds: rec });
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon size={18} color={selected ? '#667eea' : '#64748b'} />
                    <strong style={{ fontSize: '0.93rem' }}>{sys.title}</strong>
                  </div>
                  <HelpTip title={sys.title} text={sys.help} />
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {sys.desc}
                </div>
              </div>
            );
          })}
        </div>

        {/* Round Controls */}
        <div
          className="helper-row"
          style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}
        >
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canGenerate}
            onClick={onGenerateNextRound}
          >
            <Play size={16} />
            {rounds.length === 0
              ? 'شروع مسابقه و قرعه‌کشی دور اول'
              : `قرعه‌کشی دور بعدی (دور ${toFa(rounds.length + 1)})`}
          </button>

          {rounds.length > 0 && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  requestConfirm({
                    title: 'حذف آخرین دور',
                    message: `آیا از حذف دور ${toFa(rounds.length)} و نتایج آن اطمینان دارید؟`,
                    confirmText: 'حذف دور آخر',
                    danger: true,
                    onConfirm: onDeleteLastRound,
                  })
                }
              >
                <Trash2 size={15} />
                حذف دور آخر ({toFa(rounds.length)})
              </button>

              <button
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  requestConfirm({
                    title: 'پاک کردن همه دورها',
                    message: 'تمام قرعه‌کشی‌ها و نتایج بازی‌ها حذف می‌شوند اما لیست بازیکنان حفظ خواهد شد.',
                    confirmText: 'پاک کردن دورها',
                    danger: true,
                    onConfirm: onClearRounds,
                  })
                }
              >
                شروع مجدد دورها
              </button>
            </>
          )}
        </div>
        {!canGenerate && (
          <p style={{ margin: '10px 0 0', fontSize: '0.82rem', color: '#d97706' }}>
            برای شروع قرعه‌کشی حداقل ۲ بازیکن در تب «بازیکنان» اضافه کنید.
          </p>
        )}
      </div>

      {/* Tiebreak Priority */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            اولویت سیستم‌های پوئن‌شکنی (Tiebreaks)
            <HelpTip
              title="پوئن‌شکنی (Tiebreak) چیست؟"
              text="وقتی دو یا چند بازیکن در پایان مسابقه امتیاز مساوی دارند (مثلاً هر دو ۴ امتیاز گرفته‌اند)، برنامه به ترتیب این فهرست بررسی می‌کند کدام بازیکن عملکرد قوی‌تری داشته تا رتبه‌های اول، دوم و سوم دقیق مشخص شوند.\n\nروی علامت سوال کنار هر مورد بزنید تا توضیح ساده آن را ببینید."
            />
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            با فلش‌ها اولویت را جابه‌جا کنید
          </span>
        </div>

        <div className="tb-list">
          {tournament.tiebreakOrder.map((key, idx) => (
            <div key={key} className="tb-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="chip primary">{toFa(idx + 1)}</span>
                <span>{TIEBREAK_LABELS[key] || key}</span>
                <HelpTip
                  title={TIEBREAK_LABELS[key] || key}
                  text={TIEBREAK_DESCRIPTIONS[key] || 'معیار رسمی پوئن‌شکنی شطرنج.'}
                />
              </div>
              <div className="helper-row">
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 30, height: 30 }}
                  disabled={idx === 0}
                  onClick={() => moveTiebreak(idx, -1)}
                  aria-label="بالا بردن اولویت"
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 30, height: 30 }}
                  disabled={idx === tournament.tiebreakOrder.length - 1}
                  onClick={() => moveTiebreak(idx, 1)}
                  aria-label="پایین آوردن اولویت"
                >
                  <ArrowDown size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
