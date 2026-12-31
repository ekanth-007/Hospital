# UI/UX Design Specification
## Hospital & Clinic Management Website

**Design source of truth:** The Hospital & Clinic template reference selected by the project owner.

## 1. Reference fidelity rule
The implementation must reproduce the selected reference template's visual structure rather than replacing it with a new design. Match the reference's:
- Header and navigation arrangement.
- Hero section composition, image placement, and call-to-action hierarchy.
- Content section order and proportions.
- Doctor and department card style.
- Appointment form presentation.
- Footer structure.
- Typography hierarchy, color palette, borders, shadows, radii, spacing, and responsive behavior.

**Important:** The reference image/file must be added to the project assets before pixel-level design tokens can be finalized. The previous conversation included a visual search preview, not a verified source design file. Therefore exact colors, font names, dimensions, and component geometry are marked **TBD from reference**, not guessed.

## 2. Pages
1. Home
2. About
3. Departments
4. Department details
5. Doctors
6. Doctor details
7. Book appointment
8. Contact
9. Login
10. Patient dashboard
11. Doctor dashboard
12. Reception dashboard
13. Admin dashboard
14. Not found / access denied

## 3. Public page structure
### Home
Use the exact section order from the approved reference. Candidate content areas to map to the reference: hero, trust/intro content, services/departments, doctors, appointment CTA, testimonials (only if real content is supplied), contact/footer.

### Doctors
Doctor cards should show approved public profile data only: name, specialty, credentials, profile image, and a link to profile/appointment. Do not show private contact details.

### Appointment
Keep form fields concise and clearly labelled. Show validation inline, loading state, success confirmation, and an accessible error state.

## 4. Design tokens
Populate these values only after inspecting the approved reference:
- `--color-primary`
- `--color-secondary`
- `--color-accent`
- `--color-text`
- `--color-muted`
- `--color-surface`
- `--color-border`
- `--font-heading`
- `--font-body`
- `--radius-card`
- `--shadow-card`
- spacing scale
- content max-width and breakpoints

Do not select arbitrary values and call them reference-matched.

## 5. Responsive behavior
- Mobile-first implementation.
- Navigation becomes a keyboard-accessible menu on narrow screens.
- Cards reflow without horizontal overflow.
- Forms use full-width controls on mobile.
- Tables in dashboards become responsive cards or horizontally scrollable regions with clear labels.
- Maintain readable line lengths and touch targets.

## 6. Accessibility
- Semantic landmarks and heading order.
- Visible keyboard focus.
- Labels associated with form controls.
- Errors announced to assistive technology.
- Meaningful alt text for informative images.
- Decorative images hidden from assistive technology.
- Sufficient contrast verified against WCAG 2.2 AA where practical.
- Do not communicate status using color alone.

## 7. Interaction states
Every interactive component must define default, hover, focus, active, disabled, loading, success, and error states as applicable.

## 8. Assets and content
Use licensed or owner-provided hospital imagery, logo, doctor portraits, and copy. Do not present fabricated doctors, testimonials, awards, or certifications as real. Clearly label demo content in portfolio deployment.
