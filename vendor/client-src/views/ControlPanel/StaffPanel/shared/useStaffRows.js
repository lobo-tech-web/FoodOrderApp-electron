import { useState, useEffect, useCallback, useRef } from 'react';

export const useStaffRows = (load, allowed) => {
  const [state, setState] = useState({ rows: [], loading: false, error: '' });
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    if (!allowed) { setState({ rows: [], loading: false, error: '' }); return; }

    setState({ rows: [], loading: true, error: '' });

    try {
      const rows = await load();
      if (generation.current === request) setState({ rows: Array.isArray(rows) ? rows : [], loading: false, error: '' });
    } catch (error) {
      if (generation.current === request) setState({ rows: [], loading: false, error: error?.message || String(error) });
    }
  }, [load, allowed]);

  useEffect(() => {
    void refresh(); return () => { generation.current++; };
  }, [refresh]);

  return { ...state, refresh };
};