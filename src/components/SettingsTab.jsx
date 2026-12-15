import React, { useRef } from 'react';
import {
  Database,
  Download,
  Moon,
  Printer,
  RotateCcw,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { downloadFile, toFa } from '../utils/persian';
import HelpTip from './HelpTip';

export default function SettingsTab({
  state,
  darkMode,
  onToggleDarkMode,
  onImportState,
  onResetAll,
  onOpenPrintCenter,
  installPrompt,
  onInstallApp,
  isStandalone,
  requestConfirm,
  notify,
}) {
  const fileInputRef = useRef(null);

  const handleExportJSON = () => {
    const payload = {
      app: 'ChessTournamentPWA',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: {
        players: state.players,
        tournament: state.tournament,
        rounds: state.rounds,
      },
    };
    const safeName = (state.tournament?.name || 'chess_backup').replace(
      /[^\u0600-\u06FFa-zA-Z0-9_-]+/g,
      '_'
    );
    downloadFile(
      JSON.stringify(payload, null, 2),
      `${safeName}_backup.json`,
      'application/json;charset=utf-8'
    );
    notify('فایل پشتیبان کامل مسابقه (JSON) دانلود شد.', 'success');
  };

  const handleFileImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const data = parsed.data || parsed;
        if (!Array.isArray(data.players) || !data.tournament) {
          throw new Error('ساختار فایل پشتیبان معتبر نیست.');
        }
        onImportState(data);
        notify('مسابقه با موفقیت بازیابی و بارگذاری شد.', 'success');
      } catch (err) {
        notify(`خطا در خواندن فایل: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <>
      {/* Appearance & PWA Install */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Smartphone size={19} color="#667eea" />
            نصب اپلیکیشن (PWA) و ظاهر برنامه
            <HelpTip
              title="اپلیکیشن PWA آفلاین چیست؟"
              text="با نصب این برنامه روی گوشی یا کامپیوتر، دقیقاً مثل یک اپلیکیشن معمولی آیکون آن روی صفحه اصلی می‌آید و بعد از اولین بار باز کردن، حتی بدون اینترنت در سالن مسابقات مدرسه کامل کار می‌کند."
            />
          </h2>
          <span className="chip primary">۱۰۰٪ آفلاین و قابل نصب</span>
        </div>

        <div className="helper-row" style={{ justifyContent: 'space-between' }}>
          <div className="helper-row">
            <button type="button" className="btn btn-secondary" onClick={onToggleDarkMode}>
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
              {darkMode ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
            </button>

            <button type="button" className="btn btn-primary" onClick={() => onOpenPrintCenter()}>
              <Printer size={16} />
              باز کردن مرکز چاپ حرفه‌ای
            </button>
          </div>

          {isStandalone ? (
            <span className="chip primary">✓ اپلیکیشن روی دستگاه نصب شده است</span>
          ) : installPrompt ? (
            <button type="button" className="btn btn-success" onClick={onInstallApp}>
              <Smartphone size={16} />
              نصب روی گوشی / کامپیوتر
            </button>
          ) : (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              در آیفون (Safari): دکمه Share و سپس <strong>Add to Home Screen</strong> را بزنید.
            </span>
          )}
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Database size={19} color="#10b981" />
            پشتیبان‌گیری و انتقال اطلاعات
            <HelpTip
              title="پشتیبان JSON و ذخیره خودکار"
              text="اطلاعات شما به‌صورت خودکار در حافظه داخلی مرورگر (IndexedDB) ذخیره می‌شود و با بستن صفحه پاک نمی‌شود.\n\nاگر می‌خواهید مسابقه را از گوشی به کامپیوتر برای چاپ منتقل کنید، دکمه «دانلود فایل پشتیبان JSON» را بزنید و در دستگاه دوم با «بازیابی از فایل JSON» وارد کنید."
            />
          </h2>
          <span className="chip">ذخیره خودکار در IndexedDB فعال است</span>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.7 }}>
          تمام تغییرات شما به‌صورت خودکار و آفلاین روی حافظه مرورگر (IndexedDB) ذخیره می‌شوند. برای انتقال
          مسابقه به دستگاه دیگر یا نگهداری آرشیو، می‌توانید خروجی JSON بگیرید.
        </p>

        <div className="helper-row">
          <button type="button" className="btn btn-primary" onClick={handleExportJSON}>
            <Download size={16} />
            دانلود فایل پشتیبان (JSON)
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            بازیابی از فایل JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileImport}
          />
        </div>

        <div
          style={{
            marginTop: 16,
            paddingTop: 14,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            اطلاعات فعلی: <strong>{toFa(state.players.length)}</strong> بازیکن •{' '}
            <strong>{toFa(state.rounds.length)}</strong> دور برگزارشده
          </div>

          <button
            type="button"
            className="btn btn-danger"
            onClick={() =>
              requestConfirm({
                title: 'حذف کامل اطلاعات و مسابقه جدید',
                message:
                  'تمامی بازیکنان، دورها و نتایج از حافظه پاک می‌شوند و یک مسابقه جدید ایجاد می‌شود. آیا مطمئن هستید؟',
                confirmText: 'بله، پاک شود',
                danger: true,
                onConfirm: onResetAll,
              })
            }
          >
            <Trash2 size={15} />
            پاک‌سازی کامل و مسابقه جدید
          </button>
        </div>
      </div>

      {/* About / Tips */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <RotateCcw size={18} color="#764ba2" />
            راهنمای سریع برگزاری مسابقه در مدرسه
          </h2>
        </div>
        <ol style={{ margin: 0, paddingRight: 20, lineHeight: 1.9, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          <li>در تب <strong>بازیکنان</strong>، اسامی دانش‌آموزان و کلاس هرکدام را وارد کنید (یا یکجا کپی کنید).</li>
          <li>در تب <strong>مسابقه</strong>، عنوان، نام مدرسه و سیستم قرعه‌کشی را تنظیم کنید و با دکمه <strong>«اعمال خودکار پیشنهادها»</strong> بهترین تعداد دور و نفرات برتر را انتخاب نمایید.</li>
          <li>در تب <strong>بازی‌ها</strong>، با دکمه <strong>چاپ برگه قرعه‌کشی</strong> لیست میزها را چاپ کنید و پس از پایان بازی‌ها نتایج را ثبت نمایید.</li>
          <li>هنگام رسیدن به تعداد دور پیشنهادی، برنامه به شما یادآوری می‌کند؛ سپس از تب <strong>رده‌بندی</strong> پوستر نفرات اول، جدول کامل و <strong>لوح تقدیر قهرمانان</strong> را با کیفیت چاپ A4/PDF خروجی بگیرید.</li>
        </ol>
      </div>
    </>
  );
}
