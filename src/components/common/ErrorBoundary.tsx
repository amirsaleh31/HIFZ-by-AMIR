import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

function sanitizeErrorMessage(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'حدث خطأ غير متوقع أثناء تشغيل الواجهة.';
  if (trimmed.startsWith('{') && trimmed.includes('"authInfo"')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown; operationType?: unknown; path?: unknown };
      const op = typeof parsed.operationType === 'string' ? parsed.operationType : 'OP';
      const path = typeof parsed.path === 'string' ? parsed.path : '';
      const err = typeof parsed.error === 'string' ? parsed.error : 'Permission or data error';
      return `${op}${path ? ` (${path})` : ''}: ${err}`.slice(0, 260);
    } catch {
      return 'حدث خطأ تقني أو رفض صلاحية في قاعدة البيانات.';
    }
  }
  return trimmed.slice(0, 320);
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: sanitizeErrorMessage(error.message),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('HIFZ UI ErrorBoundary caught:', sanitizeErrorMessage(error.message), info.componentStack?.slice(0, 500));
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#F5F7FB] p-6 text-[#0D1B2E] dark:bg-[#07111F] dark:text-[#F1F5FA]"
        >
          <div className="max-w-lg rounded-xl border border-[#DCE3EE] bg-white p-8 dark:border-[#1F3350] dark:bg-[#0E1C31]">
            <h1 className="font-editorial text-2xl font-bold">تعذر عرض هذا الجزء مؤقتًا</h1>
            <p className="mt-3 text-sm leading-7 text-[#3E5168] dark:text-[#B8C7DB]">
              حدث خطأ تقني أو رفض صلاحية في قاعدة البيانات. يمكنك إعادة المحاولة أو العودة للصفحة الرئيسية.
            </p>
            <p className="mt-3 rounded-lg bg-[#EBF0F7] p-3 font-mono text-xs break-words text-[#52667D] dark:bg-[#07111F] dark:text-[#94A9C4]">
              {this.state.message.slice(0, 320)}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '';
              }}
              className="mt-6 inline-flex min-h-[42px] items-center rounded-lg bg-[#12694D] px-5 py-2 text-sm font-medium text-white cursor-pointer hover:bg-[#0D523C]"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
