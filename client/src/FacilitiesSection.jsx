import React from 'react';
import { Accessibility, Armchair, Microscope, Pill, Stethoscope, Hospital } from 'lucide-react';
import { Link } from 'react-router-dom';
import './facilities.css';

const icons = [Stethoscope, Microscope, Pill, Armchair, Accessibility];
export function FacilitiesSection({ content }) {
  const facilities = (content?.body || '').split('\n').map(line => {
    const [name, ...description] = line.split(' | ');
    return { name: name.trim(), description: description.join(' | ').trim() };
  }).filter(item => item.name);
  if (!facilities.length) return null;
  return <section className="facilities-section" id="facilities" aria-labelledby="facilities-title">
    <div className="container section">
      <div className="section-heading"><div><span className="eyebrow">HOSPITAL FACILITIES</span>
        <h2 id="facilities-title">{content.title || 'Hospital facilities'}</h2></div>
        <Link className="text-link" to="/contact">Ask about facilities →</Link>
      </div>
      <div className="facilities-grid">{facilities.map(({ name, description }, index) => {
        const Icon = icons[index] || Hospital;
        return <article className="facility-card" key={name}>
          <span className={`facility-icon facility-tone-${index % 3}`}><Icon size={25} aria-hidden="true"/></span>
          <h3>{name}</h3>{description && <p>{description}</p>}
        </article>;
      })}</div>
    </div>
  </section>;
}
