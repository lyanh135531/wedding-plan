import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoleProvider } from '@/context/RoleContext';
import {
  type DocumentRecord,
  computeDocumentSummary,
  filterDocumentsByType,
  formatFileKindLabel,
  formatFileSize,
} from '@/components/modules/documents/documentHelpers';
import { LiveDocumentsWorkspace } from '@/components/modules/documents/LiveDocumentsWorkspace';

const SAMPLE_DOCS: DocumentRecord[] = [
  {
    id: 'd-1',
    originalName: 'hop-dong-sanh-tiec.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: '2048000',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    isArchived: false,
  },
  {
    id: 'd-2',
    originalName: 'anh-mau-vay-cuoi.png',
    mimeType: 'image/png',
    fileSizeBytes: '512000',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    isArchived: false,
  },
];

describe('Document Helpers & LiveDocumentsWorkspace UI', () => {
  it('formats sizes, classifies MIME types, and summarizes counts accurately', () => {
    expect(formatFileSize('512')).toBe('512 B');
    expect(formatFileSize('512000')).toBe('500.0 KB');
    expect(formatFileSize('2097152')).toBe('2.0 MB');

    expect(formatFileKindLabel('image/jpeg')).toBe('Hình ảnh');
    expect(formatFileKindLabel('application/pdf')).toBe('Tài liệu PDF');

    expect(computeDocumentSummary(SAMPLE_DOCS, 2)).toEqual({
      totalItems: 2,
      imageCount: 1,
      pdfCount: 1,
      otherCount: 0,
    });

    expect(filterDocumentsByType(SAMPLE_DOCS, 'image').map((d) => d.id)).toEqual(['d-2']);
    expect(filterDocumentsByType(SAMPLE_DOCS, 'pdf').map((d) => d.id)).toEqual(['d-1']);
  });

  it('renders LiveDocumentsWorkspace with upload control and search label cleanly', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        RoleProvider,
        { initialRole: 'owner' },
        React.createElement(LiveDocumentsWorkspace)
      )
    );

    expect(html).toContain('Tài Liệu &amp; Hình Ảnh');
    expect(html).toContain('Tải tài liệu hoặc ảnh lên');
    expect(html).toContain('Tìm tài liệu theo tên');
    expect(html).toContain('Đang tải tài liệu...');
  });
});
