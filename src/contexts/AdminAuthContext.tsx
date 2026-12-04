import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { isDemoMode, getAuthStorage, getAdminSessionKey, DEMO_ASSOCIATION_ID, DEMO_ASSOCIATION_SLUG, DEMO_ADMIN_EMAIL } from '../lib/demoMode';
import { getDemoDb } from '../lib/demoStore';
import { useAssociation } from './AssociationContext';

export interface AdminSession {
  id: string; // association_id
  nome: string;
  admin_email: string;
  slug: string;
}

interface AdminAuthContextType {
  admin: AdminSession | null;
  loading: boolean;
  login: (email: string, senha: string) => Promise<{ error?: string }>;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

const SESSION_KEY = 'admin_session';

export const AdminAuthProvider = ({ children }: { children: ReactNode }) => {
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);
  const { associationData, refreshAssociation } = useAssociation(); // We need this to ensure they are logging into the right association, or we can just log them in globally based on association_id

  useEffect(() => {
    const storage = getAuthStorage();
    const key = getAdminSessionKey();
    try {
      const stored = storage?.getItem(key);
      if (stored) {
        setAdmin(JSON.parse(stored));
      } else if (import.meta.env.VITE_DEMO_MODE === 'true' && isDemoMode()) {
        const db = getDemoDb();
        const assoc = db.associations[0];
        const autoSession: AdminSession = {
          id: assoc?.id || DEMO_ASSOCIATION_ID,
          nome: assoc?.nome || 'Cote AI Proteção Veicular',
          admin_email: assoc?.admin_email || DEMO_ADMIN_EMAIL,
          slug: assoc?.slug || DEMO_ASSOCIATION_SLUG,
        };
        storage?.setItem(key, JSON.stringify(autoSession));
        setAdmin(autoSession);
      }
    } catch {
      storage?.removeItem(key);
    } finally {
      setLoading(false);
    }
  }, []);

  const login = async (email: string, senha: string): Promise<{ error?: string }> => {
    if (!email.trim() || !senha.trim()) {
      return { error: 'Preencha e-mail e senha.' };
    }

    // Busca a associação por admin_email
    const { data, error } = await supabase
      .from('associations')
      .select('id, nome, slug, admin_email, admin_senha, status')
      .eq('admin_email', email.trim().toLowerCase())
      .single();

    if (error || !data) {
      return { error: 'Administrador não encontrado.' };
    }

    if (data.status !== 'active') {
      return { error: 'Associação suspensa. Contate o suporte.' };
    }

    if (data.admin_senha !== senha) {
      return { error: 'Senha incorreta.' };
    }

    const session: AdminSession = { id: data.id, nome: data.nome, admin_email: data.admin_email, slug: data.slug };
    setAdmin(session);
    getAuthStorage()?.setItem(getAdminSessionKey(), JSON.stringify(session));
    return {};
  };

  const logout = () => {
    setAdmin(null);
    getAuthStorage()?.removeItem(getAdminSessionKey());
  };

  return (
    <AdminAuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return context;
};
