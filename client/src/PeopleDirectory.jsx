import React, { useState } from 'react';
import { ChevronRight, Search, UserRound } from 'lucide-react';
import './people-directory.css';

export function PeopleDirectory({ people = [], kind, selected, onSelect }) {
  const [search, setSearch] = useState('');
  const filtered = people.filter(person => (person.fullName || '').toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="people-directory">
    <div className="people-heading"><div><h2>{kind} directory</h2><p>{people.length} registered {kind.toLowerCase()}s</p></div></div>
    <label className="people-search"><Search size={17}/><span className="sr-only">Search {kind.toLowerCase()} names</span>
      <input type="search" placeholder={'Search ' + kind.toLowerCase() + ' names'} value={search} onChange={e => setSearch(e.target.value)}/></label>
    {filtered.length ? <ul className="people-list">{filtered.map(person => {
      const content = <><span className="people-avatar"><UserRound size={18}/></span>
        <span><strong>{person.fullName || kind}</strong>{kind === 'Doctor' && person.specialty && <small>{person.specialty}</small>}</span></>;
      return <li key={person._id}>{onSelect
        ? <button type="button" className={selected === person._id ? 'selected' : ''} onClick={() => onSelect(person._id)} aria-pressed={selected === person._id}>{content}<ChevronRight className="people-chevron" size={16} aria-hidden="true"/></button>
        : <div className="people-entry">{content}</div>}</li>;
    })}</ul> : <p className="people-empty">{search ? 'No names match your search.' : 'No ' + kind.toLowerCase() + 's registered yet.'}</p>}
  </section>;
}
