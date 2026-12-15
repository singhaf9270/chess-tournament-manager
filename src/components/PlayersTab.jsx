import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { SAMPLE_PLAYERS, formatScore, formatTiebreak, toEn, toFa } from '../utils/persian';
import { TIEBREAK_DESCRIPTIONS } from '../utils/tiebreaks';
import HelpTip from './HelpTip';

export default function PlayersTab({
  players,
  standings,
  onAddPlayer,
  onUpdatePlayer,
  onDeletePlayer,
  onBulkAdd,
  onLoadSample,
  requestConfirm,
  notify,
}) {
  const [name, setName] = useState('');
  const [team, setTeam] = useState('');
  const [rating, setRating] = useState('');
  const [seed, setSeed] = useState('');
  const [editingId, setEditingId] = useState(null);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [detailPlayerId, setDetailPlayerId] = useState(null);

  const statsMap = useMemo(() => new Map(standings.map((s) => [s.player.id, s])), [standings]);
  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const teams = useMemo(() => {
    const set = new Set();
    players.forEach((p) => {
      if (p.team?.trim()) set.add(p.team.trim());
    });
    return Array.from(set).sort();
  }, [players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => {
        if (teamFilter !== 'ALL' && (p.team || '').trim() !== teamFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.team || '').toLowerCase().includes(q) ||
          String(p.rating || '').includes(toEn(q))
        );
      })
      .sort((a, b) => (a.seed || 999) - (b.seed || 999));
  }, [players, search, teamFilter]);

  const resetForm = () => {
    setName('');
    setTeam('');
    setRating('');
    setSeed('');
    setEditingId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      notify('لطفاً نام بازیکن را وارد کنید.', 'warning');
      return;
    }
    const parsedRating = rating ? Number(toEn(rating)) || 0 : 0;
    const parsedSeed = seed ? Number(toEn(seed)) || players.length + 1 : players.length + 1;

    if (editingId) {
      onUpdatePlayer(editingId, {
        name: cleanName,
        team: team.trim(),
        rating: parsedRating,
        seed: parsedSeed,
      });
      notify('مشخصات بازیکن ویرایش شد.', 'success');
    } else {
      onAddPlayer({
        name: cleanName,
        team: team.trim(),
        rating: parsedRating,
        seed: parsedSeed,
      });
      notify(`«${cleanName}» به لیست بازیکنان اضافه شد.`, 'success');
    }
    resetForm();
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setName(p.name);
    setTeam(p.team || '');
    setRating(p.rating ? String(p.rating) : '');
    setSeed(p.seed ? String(p.seed) : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBulkSubmit = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) {
      notify('حداقل یک نام در هر خط وارد کنید.', 'warning');
      return;
    }
    const parsed = lines.map((line) => {
      const parts = line.split(/[,،|]/).map((s) => s.trim());
      return {
        name: parts[0],
        team: parts[1] || '',
        rating: parts[2] ? Number(toEn(parts[2])) || 0 : 0,
      };
    });
    onBulkAdd(parsed);
    setBulkText('');
    setBulkOpen(false);
    notify(`${toFa(parsed.length)} بازیکن با موفقیت اضافه شدند.`, 'success');
  };

  const detailStat = detailPlayerId ? statsMap.get(detailPlayerId) : null;

  return (
    <>
      {/* Add / Edit Player Form */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <UserPlus size={19} color="#667eea" />
            {editingId ? 'ویرایش بازیکن' : 'افزودن بازیکن یا تیم جدید'}
          </h2>
          <div className="helper-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBulkOpen((v) => !v)}>
              <Upload size={15} />
              ورود گروهی
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onLoadSample(SAMPLE_PLAYERS)}
            >
              <Sparkles size={15} />
              ۱۰ دانش‌آموز نمونه
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label>نام بازیکن / تیم *</label>
              <input
                className="input"
                placeholder="مثلاً: امیرحسین رضایی"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label className="label-with-help">
                تیم / کلاس (اختیاری)
                <HelpTip
                  title="تیم یا کلاس دانش‌آموز"
                  text="اگر نام کلاس یا مدرسه هر بازیکن را وارد کنید، برنامه به‌صورت خودکار در تب «رده‌بندی» جدول رده‌بندی تیمی/کلاسی هم می‌سازد و امکان فیلتر و چاپ آن را می‌دهد."
                />
              </label>
              <input
                className="input"
                placeholder="مثلاً: کلاس نهم الف"
                value={team}
                onChange={(e) => setTeam(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label-with-help">
                ریتینگ / درجه (اختیاری)
                <HelpTip
                  title="ریتینگ (Rating) چیست؟"
                  text="عددی است که سطح مهارت شطرنجی بازیکن را نشان می‌دهد (مثلاً بین ۸۰۰ تا ۲۰۰۰). در دور اول سیستم سوئیسی و حذفی، بازیکنان با ریتینگ بالاتر به‌عنوان سیدهای برتر چیده می‌شوند تا قوی‌ترین‌ها در همان دور اول به هم نخورند.\n\nاگر دانش‌آموزان ریتینگ ندارند، این فیلد را خالی بگذارید."
                />
              </label>
              <input
                className="input"
                inputMode="numeric"
                placeholder="مثلاً: 1350"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label-with-help">
                شماره بذر (Seed)
                <HelpTip
                  title="شماره بذر (Seed) چیست؟"
                  text="شماره ترتیبی اولیه بازیکن در جدول مسابقه است. در نبود ریتینگ، قرعه‌کشی دور اول بر اساس این شماره انجام می‌شود (مثلاً بذر ۱ در سیستم حذفی تا فینال با بذر ۲ روبه‌رو نمی‌شود).\n\nاگر خالی بگذارید، به ترتیب ثبت‌نام شماره‌گذاری می‌شود."
                />
              </label>
              <input
                className="input"
                inputMode="numeric"
                placeholder={toFa(players.length + 1)}
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
              />
            </div>
          </div>

          <div className="helper-row" style={{ marginTop: 12 }}>
            <button type="submit" className="btn btn-primary">
              <Plus size={17} />
              {editingId ? 'ذخیره تغییرات' : 'افزودن به مسابقه'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                انصراف از ویرایش
              </button>
            )}
          </div>
        </form>

        {bulkOpen && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div className="field">
              <label className="label-with-help">
                ورود گروهی بازیکنان
                <HelpTip
                  title="نحوه ورود گروهی"
                  text="می‌توانید لیست اسامی دانش‌آموزان را از اکسل یا واتساپ کپی کنید و در هر خط یک اسم بنویسید.\nاگر خواستید کلاس و ریتینگ هم همزمان ثبت شود، آن‌ها را با ویرگول جدا کنید:\nنام بازیکن، کلاس، ریتینگ"
                />
              </label>
              <textarea
                className="textarea"
                placeholder={'علی محمدی، نهم الف، 1300\nحسین رضایی، نهم ب\nمهدی کریمی'}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
              />
            </div>
            <div className="helper-row" style={{ marginTop: 10 }}>
              <button type="button" className="btn btn-success btn-sm" onClick={handleBulkSubmit}>
                ثبت گروهی بازیکنان
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBulkOpen(false)}>
                بستن
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Players List */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Users size={19} color="#667eea" />
            لیست شرکت‌کنندگان ({toFa(filtered.length)} از {toFa(players.length)})
          </h2>
          <div className="helper-row">
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  right: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="input"
                style={{ paddingRight: 34, minWidth: 190 }}
                placeholder="جستجوی نام یا کلاس..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {teams.length > 0 && (
              <select
                className="select"
                style={{ width: 'auto', minWidth: 140 }}
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
              >
                <option value="ALL">همه کلاس‌ها/تیم‌ها</option>
                {teams.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Users size={28} />
            </div>
            <strong>هنوز بازیکنی ثبت نشده است</strong>
            <span style={{ fontSize: '0.86rem' }}>
              نام دانش‌آموزان را وارد کنید یا برای شروع سریع دکمه «۱۰ دانش‌آموز نمونه» را بزنید.
            </span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>بذر</th>
                  <th className="right">نام بازیکن</th>
                  <th>تیم / کلاس</th>
                  <th>ریتینگ</th>
                  <th>بازی</th>
                  <th>برد/تساوی/باخت</th>
                  <th>امتیاز</th>
                  <th>
                    BH
                    <HelpTip title="بوخهولتز کامل (BH)" text={TIEBREAK_DESCRIPTIONS.buchholz} size={13} />
                  </th>
                  <th>
                    SB
                    <HelpTip title="سونه‌بورن-برگر (SB)" text={TIEBREAK_DESCRIPTIONS.sonnebornBerger} size={13} />
                  </th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const st = statsMap.get(p.id);
                  return (
                    <tr key={p.id}>
                      <td>{toFa(p.seed || '—')}</td>
                      <td className="right">
                        <strong>{p.name}</strong>
                      </td>
                      <td>{p.team ? <span className="chip">{p.team}</span> : '—'}</td>
                      <td>{p.rating ? toFa(p.rating) : '—'}</td>
                      <td>{toFa(st?.played || 0)}</td>
                      <td>
                        {toFa(st?.wins || 0)} / {toFa(st?.draws || 0)} / {toFa(st?.losses || 0)}
                      </td>
                      <td>
                        <strong style={{ color: 'var(--primary)' }}>{formatScore(st?.score || 0)}</strong>
                      </td>
                      <td>{formatTiebreak(st?.buchholz || 0)}</td>
                      <td>{formatTiebreak(st?.sonnebornBerger || 0)}</td>
                      <td>
                        <div className="helper-row" style={{ justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 32, height: 32 }}
                            title="کارنامه بازی‌ها"
                            onClick={() => setDetailPlayerId(p.id)}
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 32, height: 32 }}
                            title="ویرایش"
                            onClick={() => startEdit(p)}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 32, height: 32, color: '#ef4444' }}
                            title="حذف"
                            onClick={() =>
                              requestConfirm({
                                title: 'حذف بازیکن',
                                message: `آیا از حذف «${p.name}» اطمینان دارید؟ در صورت وجود بازی ثبت‌شده، بهتر است قبل از شروع مسابقه حذف انجام شود.`,
                                confirmText: 'حذف بازیکن',
                                danger: true,
                                onConfirm: () => {
                                  onDeletePlayer(p.id);
                                  notify(`«${p.name}» حذف شد.`, 'info');
                                },
                              })
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Player Match History Modal */}
      {detailStat && (
        <div className="modal-backdrop" onClick={() => setDetailPlayerId(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">کارنامه بازیکن: {detailStat.player.name}</h3>
              <button type="button" className="icon-btn" onClick={() => setDetailPlayerId(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="helper-row">
              <span className="chip primary">رتبه فعلی: {toFa(detailStat.rank)}</span>
              <span className="chip gold">امتیاز: {formatScore(detailStat.score)}</span>
              <span className="chip">بوخهولتز: {formatTiebreak(detailStat.buchholz)}</span>
              <span className="chip">SB: {formatTiebreak(detailStat.sonnebornBerger)}</span>
            </div>

            {detailStat.history.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center' }}>هنوز بازی ثبت‌شده‌ای ندارد.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table" style={{ minWidth: 420 }}>
                  <thead>
                    <tr>
                      <th>دور</th>
                      <th>رنگ مهره</th>
                      <th className="right">حریف</th>
                      <th>نتیجه</th>
                      <th>امتیاز کسب‌شده</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailStat.history.map((h, i) => {
                      const opp = h.opponentId ? playerMap.get(h.opponentId) : null;
                      return (
                        <tr key={i}>
                          <td>{toFa(h.round)}</td>
                          <td>
                            {h.color === 'W' ? 'سفید ⚪' : h.color === 'B' ? 'سیاه ⚫' : 'استراحت'}
                          </td>
                          <td className="right">{opp ? opp.name : 'استراحت (Bye)'}</td>
                          <td>{h.result === '0.5-0.5' ? '½ - ½' : toFa(h.result)}</td>
                          <td>
                            <strong>{formatScore(h.points)}</strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
