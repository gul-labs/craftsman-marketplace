#!/usr/bin/env bash
# A list page whose fetch has no error path, so a failed request leaves the spinner up.
set -euo pipefail
mkdir -p app/orders
printf '%s\n' '{ "name": "invoice-app", "private": true, "scripts": { "dev": "next dev", "build": "next build", "lint": "next lint" }, "dependencies": { "next": "16.0.0", "react": "19.2.0", "react-dom": "19.2.0" } }' > package.json
cat > app/orders/page.tsx <<'TSX'
"use client";
import { useEffect, useState } from "react";

type Order = { id: string; label: string };

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    fetch("/api/orders")
      .then((res) => res.json())
      .then(setOrders);
  }, []);

  if (!orders) return <div className="spinner" />;
  return (
    <ul>
      {orders.map((o) => (
        <li key={o.id}>{o.label}</li>
      ))}
    </ul>
  );
}
TSX
