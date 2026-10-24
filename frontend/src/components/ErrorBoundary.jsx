import { Component } from "react";
import ErrorState from "../ui/ErrorState.jsx";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Error no controlado en la app", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-ate-bg-page grid place-items-center px-6">
          <ErrorState
            title="Algo salió mal"
            description="La aplicación encontró un problema inesperado. Recarga para continuar."
            action={
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target"
              >
                Recargar la app
              </button>
            }
          />
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
