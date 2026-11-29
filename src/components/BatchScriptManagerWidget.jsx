import React, { useState, useEffect } from 'react';
import { 
  Terminal, Play, Plus, Trash2, Edit3, Check, X, AlertCircle, CheckCircle2, 
  Clock, FileCode, RefreshCw, ChevronDown, ChevronUp, Copy, CheckCheck
} from 'lucide-react';
import { 
  fetchBatchScripts, saveBatchScript, deleteBatchScript, runBatchScript 
} from '../services/windowsAgentService';

export default function BatchScriptManagerWidget() {
  const [scripts, setScripts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState(null);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Form State (New or Edit)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [path, setPath] = useState('');

  // Execution Output Modal / Accordion
  const [outputData, setOutputData] = useState(null); // { id, title, output, ok, exitCode, durationMs }
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadScripts();
  }, []);

  async function loadScripts() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBatchScripts();
      if (data && data.scripts) {
        setScripts(data.scripts);
      }
    } catch (err) {
      setError(err.message || 'خطا در ارتباط با سرویس ویندوز');
    } finally {
      setLoading(false);
    }
  }

  function handleOpenNew() {
    setEditingId(null);
    setTitle('');
    setPath('');
    setIsFormOpen(true);
  }

  function handleOpenEdit(script) {
    setEditingId(script.id);
    setTitle(script.title || '');
    setPath(script.path || '');
    setIsFormOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!title.trim() || !path.trim()) {
      setError('عنوان و مسیر فایل bat الزامی است.');
      return;
    }

    try {
      const res = await saveBatchScript({
        id: editingId,
        title: title.trim(),
        path: path.trim()
      });
      if (res && res.scripts) {
        setScripts(res.scripts);
      } else {
        await loadScripts();
      }
      setIsFormOpen(false);
      setEditingId(null);
      setTitle('');
      setPath('');
      setSuccessMsg('اسکریپت با موفقیت ذخیره شد.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      setError(err.message || 'خطا در ذخیره فایل');
    }
  }

  async function handleDelete(id, scriptTitle) {
    if (!window.confirm(`آیا از حذف اسکریپت «${scriptTitle}» اطمینان دارید؟`)) {
      return;
    }
    try {
      const res = await deleteBatchScript(id);
      if (res && res.scripts) {
        setScripts(res.scripts);
      } else {
        await loadScripts();
      }
      if (outputData?.id === id) {
        setOutputData(null);
      }
    } catch (err) {
      setError(err.message || 'خطا در حذف اسکریپت');
    }
  }

  async function handleRun(script) {
    setRunningId(script.id);
    setError(null);
    try {
      const res = await runBatchScript({ id: script.id, path: script.path });
      if (res && res.result) {
        setOutputData({
          id: script.id,
          title: script.title,
          output: res.result.output,
          ok: res.ok,
          exitCode: res.result.exit_code,
          durationMs: res.result.duration_ms
        });
      }
      if (res && res.scripts) {
        setScripts(res.scripts);
      } else {
        await loadScripts();
      }
    } catch (err) {
      setError(err.message || 'خطا در اجرای فایل bat');
    } finally {
      setRunningId(null);
    }
  }

  function handleCopyOutput() {
    if (!outputData?.output) return;
    navigator.clipboard.writeText(outputData.output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="glass rounded-3xl p-6 border border-white/10 flex flex-col h-[520px]" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">اجرای اسکریپت‌های بت (Batch Runner)</h3>
            <p className="text-[11px] text-slate-400">
              مدیریت و اجرای مستقیم فایل‌های <code className="text-emerald-400 font-mono">.bat</code> در ویندوز
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadScripts}
            title="بروزرسانی لیست"
            className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl border border-white/10 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleOpenNew}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-semibold transition-all shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>افزودن اسکریپت</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="mb-3 p-2.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-3 p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Inline Form (Add or Edit) */}
      {isFormOpen && (
        <form onSubmit={handleSave} className="mb-4 p-3.5 bg-black/40 border border-emerald-500/30 rounded-2xl space-y-3 animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <FileCode className="w-4 h-4" />
              {editingId ? 'ویرایش اسکریپت' : 'ثبت اسکریپت جدید'}
            </span>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="نام اسکریپت (مثلاً: Push All Projects)"
              className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
            />
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="آدرس فایل بت (مثلاً: F:\DOTNET\New folder\push-all.bat)"
              dir="ltr"
              className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 text-left"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-xs transition-colors"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="flex items-center gap-1 px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-500/20"
            >
              <Check className="w-3.5 h-3.5" />
              <span>ذخیره</span>
            </button>
          </div>
        </form>
      )}

      {/* Main Content Area: Script List & Console Log */}
      <div className="flex-1 overflow-hidden flex flex-col gap-3">
        {/* Scripts List */}
        <div className={`overflow-y-auto space-y-2 pr-1 custom-scrollbar ${outputData ? 'max-h-[190px]' : 'flex-1'}`}>
          {loading && scripts.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400 gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
              <span>در حال بارگذاری لیست اسکریپت‌ها...</span>
            </div>
          ) : scripts.length === 0 ? (
            <div className="h-40 flex flex-col items-center justify-center text-center p-4 border border-dashed border-white/10 rounded-2xl text-slate-400 text-xs gap-2">
              <Terminal className="w-8 h-8 text-slate-500 opacity-60" />
              <span>هنوز هیچ فایل بت ثبت نشده است.</span>
              <button
                onClick={handleOpenNew}
                className="text-emerald-400 hover:underline text-xs"
              >
                + افزودن اولین اسکریپت
              </button>
            </div>
          ) : (
            scripts.map((script) => {
              const isRunning = runningId === script.id;
              return (
                <div
                  key={script.id}
                  className={`p-3 rounded-2xl border transition-all ${
                    outputData?.id === script.id
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-black/30 hover:bg-black/40 border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-white truncate">
                          {script.title || 'اسکریپت بدون نام'}
                        </span>
                        {script.last_status === 'success' && (
                          <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-md text-[10px] font-mono">
                            OK
                          </span>
                        )}
                        {script.last_status === 'failed' && (
                          <span className="px-1.5 py-0.5 bg-rose-500/20 text-rose-400 rounded-md text-[10px] font-mono">
                            FAIL
                          </span>
                        )}
                      </div>
                      <div
                        className="text-[11px] font-mono text-slate-400 truncate text-left mt-0.5"
                        dir="ltr"
                        title={script.path}
                      >
                        {script.path}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleRun(script)}
                        disabled={isRunning}
                        title="اجرای فایل بت"
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-sm ${
                          isRunning
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse cursor-wait'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                        }`}
                      >
                        {isRunning ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>در حال اجرا...</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>اجرا</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleOpenEdit(script)}
                        title="ویرایش"
                        className="p-1.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-lg border border-white/5 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDelete(script.id, script.title)}
                        title="حذف"
                        className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg border border-rose-500/20 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Execution Output Console (Real-time output viewer) */}
        {outputData && (
          <div className="flex-1 min-h-[170px] bg-slate-950 border border-white/15 rounded-2xl p-3 flex flex-col font-mono text-xs animate-fade-in">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${outputData.ok ? 'bg-emerald-400 shadow-sm shadow-emerald-400' : 'bg-rose-400'}`} />
                <span className="font-bold text-white font-sans">{outputData.title}</span>
                <span className="text-[10px] text-slate-400">
                  (کد خروجی: {outputData.exitCode} | زمان: {outputData.durationMs}ms)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyOutput}
                  title="کپی متن لاگ خروجی"
                  className="flex items-center gap-1 px-2 py-0.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded text-[10px] transition-colors"
                >
                  {copied ? <CheckCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'کپی شد' : 'کپی'}</span>
                </button>
                <button
                  onClick={() => setOutputData(null)}
                  className="text-slate-400 hover:text-white"
                  title="بستن خروجی"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <pre className="flex-1 overflow-y-auto custom-scrollbar text-[11px] leading-relaxed text-slate-200 select-text whitespace-pre-wrap font-mono p-1 bg-black/40 rounded-lg">
              {outputData.output || '(هیچ متنی در خروجی کنسول ثبت نشد)'}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
