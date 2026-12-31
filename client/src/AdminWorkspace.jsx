import React, { useState } from 'react';
import { Activity, Bell, Building2, CalendarDays, ChevronDown, FileText, History, LayoutDashboard, Mail, ReceiptText, Stethoscope, Users, UsersRound, Clock } from 'lucide-react';
import './admin-workspace.css';

const groups = [
  { title: 'Workspace', items: [['Overview', LayoutDashboard], ['Appointments', CalendarDays], ['Patients', UsersRound]] },
  { title: 'Management', items: [['Doctors', Stethoscope], ['Departments', Building2], ['Schedules', Clock], ['Users', Users], ['Content', FileText]] },
  { title: 'Operations', items: [['Billing', ReceiptText], ['Notifications', Bell], ['Enquiries', Mail], ['Audit', History]] }
];
export function AdminWorkspace({ user, current, onNavigate, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = (user.fullName || 'Admin').split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase();
  return <div className="admin-workspace"><div className="admin-shell">
    <aside className="admin-sidebar" aria-label="Admin workspace navigation">
      <div className="admin-sidebar-brand"><span><Activity size={22}/></span><div><strong>Hospital Admin</strong><small>Management workspace</small></div></div>
      <button className="admin-mobile-toggle" type="button" aria-expanded={menuOpen} aria-controls="admin-navigation"
        onClick={() => setMenuOpen(!menuOpen)}>{current} <ChevronDown size={17}/></button>
      <nav id="admin-navigation" className={menuOpen ? 'open' : ''}>{groups.map(group => <div className="admin-nav-group" key={group.title}><h2>{group.title}</h2>
        {group.items.map(([label, Icon]) => <button key={label} type="button" className={current === label ? 'active' : ''}
          aria-current={current === label ? 'page' : undefined} onClick={() => { onNavigate(label); setMenuOpen(false); }}><Icon size={18}/>{label}</button>)}
      </div>)}</nav>
      <div className="admin-identity"><span>{initials}</span><div><strong>{user.fullName}</strong><small>Administrator</small></div></div>
    </aside>
    <div className="admin-content">
      <div className="admin-breadcrumb">Admin workspace <span>/</span> <strong>{current}</strong></div>
      {children}
    </div>
  </div></div>;
}
