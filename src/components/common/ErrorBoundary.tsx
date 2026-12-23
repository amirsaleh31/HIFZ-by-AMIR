import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع أثناء تشغيل الواجهة.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('HIFZ UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#F7F6F2] p-6 text-[#1E2421] dark:bg-[#111614] dark:text-[#EDF1EE]"
        >
          <div className="max-w-lg rounded-xl border border-[#E5E2DA] bg-white p-8 dark:border-[#28332F] dark:bg-[#18201D]">
            <h1 className="font-editorial text-2xl font-bold">تعذر عرض هذا الجزء مؤقتًا</h1>
            <p className="mt-3 text-sm leading-7 text-[#4C5550] dark:text-[#A3B0A9]">
              حدث خطأ تقني أو رفض صلاحية في قاعدة البيانات. يمكنك إعادة المحاولة أو العودة للصفحة الرئيسية.
            </p>
            <p className="mt-3 rounded-lg bg-[#F3F2ED] p-3 font-mono text-xs break-words text-[#5A635E] dark:bg-[#111614] dark:text-[#9BA8A1]">
              {this.state.message.slice(0, 320)}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '';
              }}
              className="mt-6 inline-flex min-h-[42px] items-center rounded-lg bg-[#1B5E4A] px-5 py-2 text-sm font-medium text-white cursor-pointer hover:bg-[#144838]"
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
