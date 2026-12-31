export const seed = {
  users: [
    { _id: 'u-patient', fullName: 'Alex Morgan', email: 'alex@example.test', role: 'PATIENT', status: 'ACTIVE' },
    { _id: 'u-doctor', fullName: 'Dr. Maya Chen', email: 'maya@example.test', role: 'DOCTOR', status: 'ACTIVE' },
    { _id: 'u-reception', fullName: 'Jordan Lee', email: 'jordan@example.test', role: 'RECEPTIONIST', status: 'ACTIVE' },
    { _id: 'u-admin', fullName: 'Taylor Reed', email: 'taylor@example.test', role: 'ADMIN', status: 'ACTIVE' },
    { _id: 'u-doctor-2', fullName: 'Dr. Noah Patel', email: 'noah@example.test', role: 'DOCTOR', status: 'ACTIVE' },
    { _id: 'u-doctor-3', fullName: 'Dr. Sofia Ellis', email: 'sofia@example.test', role: 'DOCTOR', status: 'ACTIVE' }
  ],
  patients: [{ _id: 'p-alex', userId: 'u-patient' }],
  departments: [
    { _id: 'd-heart', name: 'Cardiology', slug: 'cardiology', description: 'Heart health consultations and preventive care.', isActive: true },
    { _id: 'd-family', name: 'Family Medicine', slug: 'family-medicine', description: 'Everyday care for patients of all ages.', isActive: true },
    { _id: 'd-skin', name: 'Dermatology', slug: 'dermatology', description: 'Consultations for skin, hair and nail concerns.', isActive: true }
  ],
  doctors: [
    { _id: 'doc-maya', userId: 'u-doctor', departmentId: 'd-heart', specialty: 'Cardiology', qualifications: ['MD', 'Cardiology'], experienceYears: 12, bio: 'Focuses on preventive heart care and patient education.', publiclyListed: true },
    { _id: 'doc-noah', userId: 'u-doctor-2', departmentId: 'd-family', specialty: 'Family Medicine', qualifications: ['MD', 'Family Medicine'], experienceYears: 9, bio: 'Provides comprehensive primary care for individuals and families.', publiclyListed: true },
    { _id: 'doc-sofia', userId: 'u-doctor-3', departmentId: 'd-skin', specialty: 'Dermatology', qualifications: ['MD', 'Dermatology'], experienceYears: 8, bio: 'Supports patients with routine and specialist skin care.', publiclyListed: true }
  ],
  schedules: ['doc-maya', 'doc-noah', 'doc-sofia'].flatMap(doctorId => [1,2,3,4,5].map(dayOfWeek => ({
    _id: `${doctorId}-${dayOfWeek}`, doctorId, dayOfWeek, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30, isActive: true
  }))),
  appointments: [],
  content: [
    { _id: 'home', slug: 'home', title: 'Care that puts you first', body: 'Find the right specialist, explore our departments, and request a visit with Harborview Clinic.', published: true },
    { _id: 'about', slug: 'about', title: 'About Harborview Clinic', body: 'Harborview Clinic is a demonstration clinic focused on accessible, coordinated outpatient care.', published: true }
  ],
  enquiries: [], audit: []
};
