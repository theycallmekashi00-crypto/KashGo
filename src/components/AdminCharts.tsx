import React from 'react';
import { Ride, VehicleType } from '../types';
import { formatPKR, vehicleLabel } from '../utils/helpers';

export const AdminCharts: React.FC<{ rides: Ride[] }> = ({ rides }) => {
  // 1. Last 7 days buckets
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toDateString();
    const label = d.toLocaleDateString('en-PK', { weekday: 'short' });
    const dayRides = rides.filter((r) => new Date(r.createdAt).toDateString() === key);
    const revenue = dayRides
      .filter((r) => r.status === 'completed')
      .reduce((acc, r) => acc + r.finalFare, 0);
    return { key, label, count: dayRides.length, revenue };
  });

  const maxDayCount = Math.max(1, ...last7Days.map((d) => d.count));
  const maxDayRev = Math.max(1, ...last7Days.map((d) => d.revenue));

  // 2. Vehicle type breakdown
  const vehicleTypes: VehicleType[] = ['bike', 'rickshaw', 'car', 'ac_car'];
  const vehicleCounts = vehicleTypes.map((vt) => ({
    vt,
    label: vehicleLabel(vt, 'en'),
    count: rides.filter((r) => r.vehicleType === vt).length,
  }));
  const maxVehicleCount = Math.max(1, ...vehicleCounts.map((v) => v.count));

  // 3. Peak hours (6 buckets of 4 hours)
  const hourBuckets = [
    { label: '06-09', start: 6, end: 9 },
    { label: '09-12', start: 9, end: 12 },
    { label: '12-15', start: 12, end: 15 },
    { label: '15-18', start: 15, end: 18 },
    { label: '18-21', start: 18, end: 21 },
    { label: '21-24', start: 21, end: 24 },
  ].map((b) => ({
    ...b,
    count: rides.filter((r) => {
      const hr = new Date(r.createdAt).getHours();
      return hr >= b.start && hr < b.end;
    }).length,
  }));
  const maxHourCount = Math.max(1, ...hourBuckets.map((h) => h.count));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Rides per day */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Rides per Day (Last 7 Days)</h3>
          <span className="text-xs text-slate-500 font-mono-nums">
            Total {last7Days.reduce((s, d) => s + d.count, 0)}
          </span>
        </div>
        <div className="h-36 flex items-end gap-2 pt-2">
          {last7Days.map((d) => (
            <div key={d.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-[10px] font-mono-nums text-slate-500">{d.count}</span>
              <div
                style={{ height: `${Math.max(8, (d.count / maxDayCount) * 100)}%` }}
                className="w-full max-w-[32px] rounded-t-md bg-[#16A34A] transition-all"
              />
              <span className="text-[10px] text-slate-500">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Revenue per day */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Revenue per Day (Last 7 Days)</h3>
          <span className="text-xs text-[#16A34A] font-mono-nums font-semibold">
            {formatPKR(last7Days.reduce((s, d) => s + d.revenue, 0))}
          </span>
        </div>
        <div className="h-36 flex items-end gap-2 pt-2">
          {last7Days.map((d) => (
            <div key={d.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-[9px] font-mono-nums text-slate-500 truncate max-w-full">
                {d.revenue > 0 ? `${Math.round(d.revenue / 100) / 10}k` : '0'}
              </span>
              <div
                style={{ height: `${Math.max(8, (d.revenue / maxDayRev) * 100)}%` }}
                className="w-full max-w-[32px] rounded-t-md bg-emerald-600/85 dark:bg-emerald-500/80 transition-all"
              />
              <span className="text-[10px] text-slate-500">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Rides by Vehicle Type */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h3 className="text-sm font-bold">Rides by Vehicle Type</h3>
        <div className="space-y-2.5">
          {vehicleCounts.map((v) => (
            <div key={v.vt} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium">{v.label}</span>
                <span className="font-mono-nums font-semibold">{v.count}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${(v.count / maxVehicleCount) * 100}%` }}
                  className="h-full rounded-full bg-[#16A34A]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Peak Hours */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h3 className="text-sm font-bold">Peak Hours Distribution</h3>
        <div className="h-32 flex items-end gap-2 pt-2">
          {hourBuckets.map((h) => (
            <div key={h.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-[10px] font-mono-nums text-slate-500">{h.count}</span>
              <div
                style={{ height: `${Math.max(8, (h.count / maxHourCount) * 100)}%` }}
                className="w-full max-w-[34px] rounded-t-md bg-slate-800 dark:bg-slate-200 transition-all"
              />
              <span className="text-[10px] font-mono-nums text-slate-500">{h.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
