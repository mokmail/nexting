
import React from 'react';
import { Document, Department, SourceType, Group } from './types';

export const MOCK_DOCUMENTS: Document[] = [
  {
    id: '1',
    title: 'Company Remote Work Policy 2024',
    content: 'All employees are eligible for up to 3 days of remote work per week. Requests must be approved by department heads. Mandatory office days are Wednesdays for all hands meetings.',
    sourceType: 'SharePoint',
    sourceUrl: 'https://sharepoint.nexus.com/policies/remote-work',
    department: 'HR',
    lastUpdated: '2024-01-15'
  },
  {
    id: '2',
    title: 'Nexus API Documentation - V2.5',
    content: 'The Nexus API uses OAuth2 for authentication. Endpoints are rate-limited to 1000 requests per minute. Use the /v2/search endpoint for vector-based queries.',
    sourceType: 'InternalWiki',
    sourceUrl: 'https://wiki.nexus.com/api/v2.5',
    department: 'Engineering',
    lastUpdated: '2024-02-10'
  },
  {
    id: '3',
    title: 'Q1 Sales Targets - EMEA Region',
    content: 'Our target for Q1 in EMEA is $2.5M. Focus on cloud-native solutions and enterprise security audits. Expansion into the DACH region is a primary priority.',
    sourceType: 'Confluence',
    sourceUrl: 'https://nexus.atlassian.net/wiki/sales/q1-emea',
    department: 'Sales',
    lastUpdated: '2024-03-01'
  },
  {
    id: '4',
    title: 'Security Onboarding Guide',
    content: 'Standard security practices include mandatory MFA, periodic password rotations, and annual phishing training. Report suspicious emails to security@nexus.com.',
    sourceType: 'PDF',
    sourceUrl: 'https://internal.storage.nexus/docs/security-guide.pdf',
    department: 'Security',
    lastUpdated: '2023-11-20'
  },
  {
    id: '5',
    title: 'Project Phoenix Roadmap',
    content: 'Project Phoenix aims to modernize our legacy database systems. Migration completion expected in Q4 2024. Phase 1 focuses on PostgreSQL integration.',
    sourceType: 'GitHub',
    sourceUrl: 'https://github.com/nexus-org/phoenix/wiki',
    department: 'Engineering',
    lastUpdated: '2024-03-12'
  }
];

export const MOCK_DEPARTMENTS: Department[] = [
  { id: 'dep1', name: 'Präsident', headCount: 150 },
  { id: 'dep2', name: 'Präs 1', headCount: 20 },
  { id: 'dep3', name: 'Präs 2', headCount: 45 },
  { id: 'dep4', name: 'Präs 3', headCount: 12 },
  { id: 'dep5', name: 'Präs 4', headCount: 30 },
  { id:'dep6', name:'Gruppe G' , headCount:10}
];

export const MOCK_GROUPS: Group[] = [
  { 
    id: 'g1', 
    name: 'Admin Core', 
    members: 5, 
    permissions: ['Full Access', 'System Orchestration'],
    allowedSources: ['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF', 'LocalFiles']
  },
  { 
    id: 'g2', 
    name: 'Project Phoenix Leads', 
    members: 12, 
    permissions: ['Write Access: Engineering Repo'],
    allowedSources: ['GitHub', 'InternalWiki', 'LocalFiles']
  },
  { 
    id: 'g3', 
    name: 'EMEA Sales Force', 
    members: 38, 
    permissions: ['Read Access: Sales Hub'],
    allowedSources: ['Confluence', 'SharePoint']
  }
];

export const SOURCE_ICONS: Record<SourceType, React.ReactNode> = {
  SharePoint: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  ),
  Confluence: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
  ),
  GitHub: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  ),
  Slack: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
    </svg>
  ),
  InternalWiki: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  PDF: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  ),
  LocalFiles: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
  )
};
