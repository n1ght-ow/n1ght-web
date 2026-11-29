import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ViewErrorBoundaryProps {
  children: ReactNode;
  resetKey: string;
  onReturnHome: () => void;
}

interface ViewErrorBoundaryState {
  hasError: boolean;
}

export class ViewErrorBoundary extends Component<
  ViewErrorBoundaryProps,
  ViewErrorBoundaryState
> {
  state: ViewErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ViewErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ViewErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error boundary prevents full-page crash; fallback lets user recover cleanly.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 py-24 text-center">
          <p className="font-mono-tabular text-xs tracking-[0.2em] text-[#d4a853]">
            EXHIBITION RECOVERY
          </p>
          <h2 className="mt-3 text-2xl font-semibold text-[#f5f2ec]">
            当前展区加载遇到异常
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#9ca2ae]">
            已隔离本次渲染错误，其余展区不受影响。你可以重试当前展区或返回主站首页。
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="inline-flex h-10 cursor-pointer items-center rounded-md bg-[#f2efe9] px-4 text-xs font-medium text-[#0b0c0e] transition-colors hover:bg-[#d4a853]"
            >
              重试当前展区
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onReturnHome();
              }}
              className="inline-flex h-10 cursor-pointer items-center rounded-md border border-white/15 px-4 text-xs text-[#eae7e1] transition-colors hover:border-[#d4a853] hover:text-[#d4a853]"
            >
              返回首页
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
