"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  { name: "Employees", path: "/" },
  { name: "Agent", path: "/agent" },
  { name: "Knowledge", path: "/knowledge" },
  { name: "Observability", path: "/observability" },
];

/** The menu on every page, with the current page highlighted. */
export function Menu() {
  const currentPath = usePathname();

  return (
    <nav className="border-b border-gray-200">
      <ul className="mx-auto flex max-w-5xl flex-wrap gap-x-4 px-4 sm:gap-x-6 sm:px-6">
        {pages.map(({ name, path }) => (
          <li key={path}>
            <Link
              href={path}
              aria-current={path === currentPath ? "page" : undefined}
              className="block border-b-2 border-transparent py-3 text-sm font-medium text-gray-600 hover:text-gray-900 aria-[current=page]:border-gray-900 aria-[current=page]:text-gray-900"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
