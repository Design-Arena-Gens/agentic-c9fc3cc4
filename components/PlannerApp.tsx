"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createScheduler, formatDow } from '../lib/scheduler';
import { loadTasks, saveTasks } from '../lib/storage';
import type { Task } from '../lib/types';

const DOW = [
  { id: 0, label: 'Sun' },
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' }
];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function requestNotifPermission() {
  if (typeof Notification === 'undefined') return Promise.resolve('denied');
  if (Notification.permission === 'granted') return Promise.resolve('granted');
  return Notification.requestPermission();
}

async function showNotification(title: string, body: string) {
  const data = { body, data: { url: '/' }, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png' } as NotificationOptions;
  try {
    const reg = await (navigator.serviceWorker?.getRegistration?.());
    if (reg && reg.showNotification) {
      await reg.showNotification(title, data);
      return true;
    }
  } catch {}

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(title, data);
    return true;
  }
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: 'notify', payload: { title, options: data } });
  } catch {}
  return false;
}

function beep(durationMs = 1200) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {}
}

export default function PlannerApp() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [days, setDays] = useState<number[]>([]);
  const [notes, setNotes] = useState('');
  const [notif, setNotif] = useState<{ text: string } | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const schedulerRef = useRef<ReturnType<typeof createScheduler> | null>(null);

  useEffect(() => {
    setTasks(loadTasks());
    setPermission((typeof Notification !== 'undefined' ? Notification.permission : 'denied') as NotificationPermission);
  }, []);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    if (!schedulerRef.current) {
      schedulerRef.current = createScheduler(tasks, evt => {
        const msg = `It's ${evt.time} ? ${evt.title}`;
        setNotif({ text: msg });
        beep();
        showNotification('Task Reminder', msg);
      });
      schedulerRef.current.start();
    } else {
      schedulerRef.current.refresh(tasks);
    }
    return () => { schedulerRef.current?.stop(); };
  }, [tasks]);

  const sorted = useMemo(() => {
    const copy = tasks.slice();
    copy.sort((a, b) => a.time.localeCompare(b.time));
    return copy;
  }, [tasks]);

  const toggleDow = (d: number) => {
    setDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  };

  const addTask = useCallback(() => {
    if (!title.trim()) return;
    const task: Task = { id: uid(), title: title.trim(), time, daysOfWeek: days.slice(), enabled: true, notes: notes.trim() || undefined };
    setTasks(prev => [...prev, task]);
    setTitle('');
    setNotes('');
  }, [title, time, days, notes]);

  const removeTask = (id: string) => setTasks(prev => prev.filter(t => t.id !== id));
  const toggleEnabled = (id: string) => setTasks(prev => prev.map(t => t.id === id ? { ...t, enabled: !t.enabled } : t));

  const reqPerm = async () => {
    const p = await requestNotifPermission();
    setPermission(p);
    setNotif({ text: p === 'granted' ? 'Notifications enabled' : 'Notifications blocked' });
  };

  return (
    <div className="container">
      <header className="header">
        <div className="brand">
          <div className="brand-logo" />
          <div>
            <h1>Day Planner</h1>
            <p>Pre-plan your day and get timely alarms</p>
          </div>
        </div>
        <div className="perm card" style={{ padding: 10 }}>
          <p>Notifications: <span className="badge">{permission}</span></p>
          {permission !== 'granted' && <button className="primary" onClick={reqPerm}>Enable</button>}
        </div>
      </header>

      <div className="grid" style={{ marginTop: 16 }}>
        <section className="card">
          <h3 style={{ margin: '6px 0 12px' }}>Add activity</h3>
          <div className="input-row">
            <input className="input" placeholder="Activity title" value={title} onChange={e => setTitle(e.target.value)} />
            <input className="input" type="time" value={time} onChange={e => setTime(e.target.value)} />
            <select className="input" value={days.length === 0 ? 'everyday' : 'custom'} onChange={e => setDays(e.target.value === 'everyday' ? [] : days)}>
              <option value="everyday">Every day</option>
              <option value="custom">Custom days</option>
            </select>
            <input className="input" placeholder="Notes (optional)" value={notes} onChange={e => setNotes(e.target.value)} />
            <button className="primary" onClick={addTask}>Add</button>
          </div>
          { (days.length > 0) && (
            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {DOW.map(d => (
                <button key={d.id} className={days.includes(d.id) ? 'warning' : 'ghost'} onClick={() => toggleDow(d.id)}>{d.label}</button>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h3 style={{ margin: '6px 0 12px' }}>Tips</h3>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)' }}>
            <li>Keep this tab open to hear alarms on time.</li>
            <li>Enable notifications to get system alerts.</li>
            <li>Use custom days for weekday/weekend routines.</li>
          </ul>
        </section>
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ margin: '6px 0 12px' }}>Today's schedule</h3>
          <span className="badge">{new Date().toLocaleDateString()}</span>
        </div>
        <div className="list">
          {sorted.length === 0 && <div className="item"><div>No activities yet. Add your first one above.</div></div>}
          {sorted.map(t => (
            <div className="item" key={t.id}>
              <div>
                <div className="item-title">{t.title}</div>
                <div className="item-sub">{t.notes || formatDow(t.daysOfWeek)}</div>
              </div>
              <div><span className="badge">{t.time}</span></div>
              <div><button className={t.enabled ? 'ghost' : 'warning'} onClick={() => toggleEnabled(t.id)}>{t.enabled ? 'Enabled' : 'Disabled'}</button></div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="danger" onClick={() => removeTask(t.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {notif && (
        <div className="toast">
          {notif.text}
        </div>
      )}

      <footer>Built for your day ? Notifications work while tab is open</footer>
    </div>
  );
}
