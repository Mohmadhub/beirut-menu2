import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع في عرض الصفحة',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught an error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          dir="rtl"
          className="flex min-h-screen flex-col items-center justify-center bg-white px-4 text-center"
        >
          <div className="w-full max-w-md rounded-[20px] border border-[#F1F1F1] bg-white p-6 shadow-sm">
            <h1 className="text-lg font-extrabold text-[#111827]">
              عذراً، حدث خطأ أثناء تحميل الصفحة
            </h1>
            <p className="mt-2 text-xs text-[#6B7280] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-[12px] bg-[#C9182B] px-6 text-sm font-bold text-white hover:bg-[#A91020] transition-colors"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
