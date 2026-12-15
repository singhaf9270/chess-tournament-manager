import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  GitBranch,
  Play,
  RefreshCw,
  Settings2,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import { getRecommendedRounds } from '../utils/pairing';
import { toFa } from '../utils/persian';
import { TIEBREAK_LABELS } from '../utils/tiebreaks';

const SYSTEMS = [
  {
    id: 'swiss',
    title: 'سیستم سوئیسی (هلندی FIDE)',
    desc: 'بهترین گزینه برای مسابقات دانش‌آموزی؛ بدون حذف بازیکن، تعادل رنگ مهره و بدون تکرار حریف.',
    icon: Sliders,
  },
  {
    id: 'round-robin',
    title: 'سیستم دوره‌ای (برگر)',
    desc: 'هر بازیکن با تمام شرکت‌کنندگان دیگر یک‌بار مسابقه می‌دهد؛ مناسب گروه‌های ۴ تا ۱۲ نفره.',
    icon: RefreshCw,
  },
  {
    id: 'knockout',
    title: 'سیستم حذفی (تک‌حذفی)',
    desc: 'بازنده حذف و برنده به مرحله بعد صعود می‌کند؛ همراه با نمودار درختی (Bracket) زنده و قابل چاپ.',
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
}) {
  const recommended = getRecommendedRounds(players.length, tournament.system);
  const canGenerate = players.length >= 2;

  const moveTiebreak = (index, direction) => {
    const arr = [...tournament.tiebreakOrder];
    const target = index + direction;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    onUpdateTournament({ tiebreakOrder: arr });
  };

  return (
    <>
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
            <label>تعداد کل دورها (پیشنهادی: {toFa(recommended)})</label>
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
                onClick={() => onUpdateTournament({ totalRounds: recommended })}
              >
                پیشنهادی ({toFa(recommended)})
              </button>
            </div>
          </div>
          <div className="field">
            <label>تعداد نفرات برتر (Top-N جهت تقدیر/صعود)</label>
            <input
              type="number"
              min={1}
              max={50}
              className="input"
              value={tournament.topN}
              onChange={(e) => onUpdateTournament({ topN: Math.max(1, Number(e.target.value) || 3) })}
            />
          </div>
          <div className="field">
            <label>امتیاز استراحت (Bye)</label>
            <select
              className="select"
              value={String(tournament.byePoints)}
              onChange={(e) => onUpdateTournament({ byePoints: Number(e.target.value) })}
            >
              <option value="1">امتیاز کامل (۱ امتیاز) — استاندارد مدرسه</option>
              <option value="0.5">نیم‌امتیاز (½ امتیاز)</option>
            </select>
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
              <button
                key={sys.id}
                type="button"
                className={`system-card ${selected ? 'selected' : ''}`}
                disabled={rounds.length > 0 && !selected}
                onClick={() => {
                  const rec = getRecommendedRounds(players.length, sys.id);
                  onUpdateTournament({ system: sys.id, totalRounds: rec });
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Icon size={18} color={selected ? '#667eea' : '#64748b'} />
                  <strong style={{ fontSize: '0.93rem' }}>{sys.title}</strong>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {sys.desc}
                </div>
              </button>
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
          <h2 className="card-title">اولویت سیستم‌های پوئن‌شکنی (Tiebreaks)</h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            با فلش‌ها اولویت را جابه‌جا کنید
          </span>
        </div>

        <div className="tb-list">
          {tournament.tiebreakOrder.map((key, idx) => (
            <div key={key} className="tb-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="chip primary">{toFa(idx + 1)}</span>
                <span>{TIEBREAK_LABELS[key] || key}</span>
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
