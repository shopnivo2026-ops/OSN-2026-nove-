import React from 'react';
import { AlertCircleIcon } from './ScoutIcons';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error): void {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F3F6FA] p-6" dir="rtl">
          <div className="scout-message-card max-w-md w-full text-center">
            <div className="scout-accent-bar" />
            <div className="p-8 space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
                <AlertCircleIcon className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-[var(--font-display)] text-xl font-extrabold text-[#073B70]">
                  حدث خطأ غير متوقع
                </h1>
                <p className="text-sm text-[#52657A] break-words leading-relaxed">
                  {this.state.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="scout-btn scout-btn-primary"
              >
                إعادة تحميل الصفحة
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
