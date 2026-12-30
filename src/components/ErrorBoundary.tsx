import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Something went wrong while connecting to the lobby.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && typeof parsed.error === 'string') {
        message = `${parsed.error}${parsed.path ? ` (${parsed.operationType ?? 'op'} ${parsed.path})` : ''}`;
      }
    } catch {
      if (error.message) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <main className="flex h-screen w-screen items-center justify-center bg-[#09111d] px-6 text-[#f4efe2]">
          <div className="w-full max-w-md rounded-lg border border-[#d6ae55]/45 bg-[#0e1726] p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#f6c959]">
              Lobby Connection Error
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#c6d4e4]">
              {this.state.message}
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#ffe294]/70 bg-gradient-to-b from-[#f3cb60] to-[#c7952d] px-5 py-2 font-display text-base font-bold text-[#10141c] transition-[filter] duration-150 hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
              >
                Return to MatchMaker
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
