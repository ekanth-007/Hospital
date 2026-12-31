import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout, SessionProvider } from './shared';
import { Home, About, Departments, DepartmentDetail, Doctors, DoctorDetail, Contact, Login, Register, Book, NotFound } from './public';
import { Portal } from './portal';
import './styles.css';
import './public-layout.css';
import './patient-brief.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><SessionProvider><Routes>
  <Route element={<Layout/>}>
    <Route index element={<Home/>}/><Route path="about" element={<About/>}/>
    <Route path="departments" element={<Departments/>}/><Route path="departments/:slug" element={<DepartmentDetail/>}/>
    <Route path="doctors" element={<Doctors/>}/><Route path="doctors/:id" element={<DoctorDetail/>}/>
    <Route path="contact" element={<Contact/>}/><Route path="book" element={<Book/>}/>
    <Route path="login" element={<Login/>}/><Route path="register" element={<Register/>}/>
    <Route path="admin" element={<Navigate to="/portal?tab=Administration" replace/>}/>
    <Route path="portal" element={<Portal/>}/><Route path="*" element={<NotFound/>}/>
  </Route>
</Routes></SessionProvider></BrowserRouter></React.StrictMode>);
