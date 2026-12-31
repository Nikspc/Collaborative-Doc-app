import { useState } from 'react';
import { useAuth } from './auth/AuthContext';
import AuthScreen from './components/AuthScreen';
import Dashboard from './components/Dashboard';
import Editor from './components/Editor';

export default function App() {
  const { user, loading } = useAuth();
  const [activeId, setActiveId] = useState(null);

  if (loading) return <div className="splash">Loading CollabDocs…</div>;
  if (!user) return <AuthScreen />;
  if (activeId) {
    return (
      <Editor
        key={activeId}
        docId={activeId}
        onBack={() => setActiveId(null)}
        onDeleted={() => setActiveId(null)}
      />
    );
  }
  return <Dashboard onOpen={(id) => setActiveId(id)} />;
}
