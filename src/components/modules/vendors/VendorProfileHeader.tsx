'use client';

import * as React from 'react';
import { Edit3, Trash2, Plus, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { VendorDto } from '@/schemas/vendors';
import { STATUS_CONFIG, SERVICE_TYPE_LABELS } from './constants';

export interface VendorProfileHeaderProps {
  vendor: VendorDto;
  isOwner: boolean;
  onEditClick: () => void;
  onDeleteClick: () => void;
  onAddQuoteClick: () => void;
}

export const VendorProfileHeader: React.FC<VendorProfileHeaderProps> = ({
  vendor,
  isOwner,
  onEditClick,
  onDeleteClick,
  onAddQuoteClick,
}) => {
  const statusInfo = STATUS_CONFIG[vendor.status] || {
    label: vendor.status,
    variant: 'neutral' as const,
  };
  const serviceLabel =
    SERVICE_TYPE_LABELS[vendor.service_type] || vendor.service_type;

  return React.createElement(
    'div',
    {
      className:
        'relative overflow-hidden rounded-2xl bg-[#173C33] text-white px-5 py-5 sm:px-7 sm:py-6 mb-6 shadow-[0_14px_34px_-16px_rgba(23,60,51,0.38)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4',
    },
    React.createElement('div', {
      'aria-hidden': 'true',
      className:
        'pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#D4BF8F]/15 blur-2xl',
    }),
    React.createElement(
      'div',
      { className: 'relative space-y-2 min-w-0' },
      React.createElement(
        'div',
        { className: 'flex items-center gap-2.5 flex-wrap' },
        React.createElement(
          'h1',
          { className: 'text-2xl md:text-3xl font-serif font-medium text-white tracking-tight' },
          vendor.name
        ),
        React.createElement(StatusBadge, {
          text: statusInfo.label,
          variant: statusInfo.variant,
        }),
        React.createElement(
          'span',
          {
            className:
              'text-xs text-[#EFE1BE] bg-white/10 px-2.5 py-0.5 rounded-full border border-white/15 font-medium',
          },
          serviceLabel
        ),
        vendor.rating &&
          React.createElement(
            'span',
            {
              className:
                'inline-flex items-center gap-1 text-xs text-[#EFE1BE] bg-[#D4BF8F]/20 px-2.5 py-0.5 rounded-full border border-[#D4BF8F]/40 font-semibold',
            },
            React.createElement(Star, { className: 'w-3.5 h-3.5 fill-[#D4BF8F] text-[#D4BF8F]', 'aria-hidden': 'true' }),
            `${vendor.rating} / 5 sao`
          )
      ),
      vendor.address &&
        React.createElement(
          'p',
          { className: 'text-xs sm:text-sm text-white/75' },
          vendor.address
        )
    ),

    // Action buttons (Strict AT03, AT41: Only for Owner, hidden from Family view)
    isOwner &&
      React.createElement(
        'div',
        { className: 'relative flex items-center gap-2 flex-wrap self-stretch md:self-auto shrink-0' },
        React.createElement(
          Button,
          {
            variant: 'secondary',
            onClick: onEditClick,
            className: 'min-h-[44px] bg-white/10 hover:bg-white/20 text-white border-white/20',
            leftIcon: React.createElement(Edit3, { className: 'w-4 h-4', 'aria-hidden': 'true' }),
          },
          'Sửa thông tin'
        ),
        React.createElement(
          Button,
          {
            variant: 'ghost',
            onClick: onDeleteClick,
            className: 'text-[#FCA5A5] hover:bg-danger/30 min-h-[44px]',
            leftIcon: React.createElement(Trash2, { className: 'w-4 h-4', 'aria-hidden': 'true' }),
          },
          'Xóa'
        ),
        React.createElement(
          Button,
          {
            variant: 'primary',
            className: 'bg-[#D4BF8F] hover:bg-[#DFCE9F] border-[#D4BF8F] hover:border-[#DFCE9F] text-[#173C33] font-semibold min-h-[44px]',
            onClick: onAddQuoteClick,
            leftIcon: React.createElement(Plus, { className: 'w-4 h-4', 'aria-hidden': 'true' }),
          },
          'Thêm báo giá'
        )
      )
  );
};
