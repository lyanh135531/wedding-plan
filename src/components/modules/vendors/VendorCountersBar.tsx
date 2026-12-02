'use client';

import * as React from 'react';
import { Building2, CheckCircle2, Clock, FileText } from 'lucide-react';
import { VendorDto, VendorSummaryDto } from '@/schemas/vendors';

export interface VendorCountersBarProps {
  vendors: (VendorDto | VendorSummaryDto)[];
  totalCount?: number;
}

export const VendorCountersBar: React.FC<VendorCountersBarProps> = ({
  vendors,
  totalCount,
}) => {
  const total = totalCount !== undefined ? totalCount : vendors.length;

  const researchingOrContacted = vendors.filter(
    (v) => v.status === 'researching' || v.status === 'contacted'
  ).length;

  const quotedOrShortlisted = vendors.filter(
    (v) => v.status === 'quoted' || v.status === 'shortlisted'
  ).length;

  const selectedCount = vendors.filter((v) => v.status === 'selected').length;

  const counters = [
    {
      label: 'Tổng số đối tác',
      value: total,
      sublabel: 'Tất cả các dịch vụ',
      icon: React.createElement(Building2, { className: 'w-4 h-4 text-[#173C33]', 'aria-hidden': 'true' }),
      cardClass: 'bg-[#FAF8F4] border-[#ECE7DC]',
      badgeClass: 'bg-white border border-[#ECE7DC]',
      valueClass: 'text-primary-luxury',
    },
    {
      label: 'Đang tìm hiểu / Liên hệ',
      value: researchingOrContacted,
      sublabel: 'Chờ nhận thông tin',
      icon: React.createElement(Clock, { className: 'w-4 h-4 text-text-muted', 'aria-hidden': 'true' }),
      cardClass: 'bg-[#FAF8F4] border-[#ECE7DC]',
      badgeClass: 'bg-white border border-[#ECE7DC]',
      valueClass: 'text-text-main',
    },
    {
      label: 'Đã nhận báo giá',
      value: quotedOrShortlisted,
      sublabel: 'Đang cân nhắc so sánh',
      icon: React.createElement(FileText, { className: 'w-4 h-4 text-[#9A7222]', 'aria-hidden': 'true' }),
      cardClass: 'bg-[#FAF8F4] border-[#ECE7DC]',
      badgeClass: 'bg-[#FAF3E0] border border-[#E5D7B8]',
      valueClass: 'text-text-main',
    },
    {
      label: 'Đã chốt hợp đồng',
      value: selectedCount,
      sublabel: 'Đã liên kết ngân sách',
      icon: React.createElement(CheckCircle2, { className: 'w-4 h-4 text-[#173C33]', 'aria-hidden': 'true' }),
      cardClass: 'bg-[#F3F8F5] border-[#D4E3DA]',
      badgeClass: 'bg-white border border-[#D4E3DA]',
      valueClass: 'text-[#173C33]',
    },
  ];

  return React.createElement(
    'div',
    {
      className: 'grid grid-cols-2 lg:grid-cols-4 gap-3',
      role: 'region',
      'aria-label': 'Chỉ số tổng quan nhà cung cấp',
    },
    counters.map((c, idx) =>
      React.createElement(
        'div',
        {
          key: idx,
          className: `rounded-xl border px-4 py-3.5 flex items-start justify-between gap-2 transition-colors ${c.cardClass}`,
        },
        React.createElement(
          'div',
          { className: 'space-y-0.5 min-w-0' },
          React.createElement(
            'p',
            { className: 'text-[11px] font-medium text-text-muted truncate' },
            c.label
          ),
          React.createElement(
            'p',
            { className: `text-xl sm:text-2xl font-semibold tabular-nums tracking-tight ${c.valueClass}` },
            c.value
          ),
          React.createElement(
            'p',
            { className: 'text-[11px] text-text-muted/85 truncate' },
            c.sublabel
          )
        ),
        React.createElement(
          'div',
          {
            className: `w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${c.badgeClass}`,
          },
          c.icon
        )
      )
    )
  );
};
