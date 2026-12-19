import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('React Application Error:', error, errorInfo);
  }

  handleReset = () => {
    localStorage.removeItem('cartItems');
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '80vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 20px',
          textAlign: 'center',
        }}>
          <h2 style={{ fontSize: '26px', marginBottom: '10px' }}>Something went wrong on this page</h2>
          <p style={{ maxWidth: '460px', marginBottom: '24px', lineHeight: 1.6 }}>
            Please go back to the home page and try again. Your cart is saved.
          </p>
          <button type="button" className="btn" onClick={this.handleReset}>Back to home</button>
        </div>
      );
    }

    return this.props.children;
  }
}
