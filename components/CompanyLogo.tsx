'use client';

import { useState } from 'react';
import { companyDomain } from '@/lib/data/targetCompanies';
import { TargetIcon } from '@/components/icons';

/**
 * Company logo via Google's public favicon service (zero assets to
 * maintain). Falls back to the generic target icon if the company has no
 * known domain or the image fails to load.
 */
export default function CompanyLogo({
  company,
  className = 'h-8 w-8',
}: {
  company: string;
  className?: string;
}) {
  const domain = companyDomain(company);
  const [failed, setFailed] = useState(false);

  if (!domain || failed) {
    return (
      <span className={`grid flex-none place-items-center rounded-lg bg-primary/10 text-primary ${className}`}>
        <TargetIcon className="h-4 w-4" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
      alt={`${company} logo`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`flex-none rounded-lg bg-white object-contain p-1 ring-1 ring-hairline ${className}`}
    />
  );
}
