"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useAnalytics } from "@/components/Analytics/AnalyticsProvider";

interface ChartData {
  name: string;
  reviews: number;
  avgTime: number;
}

interface DailyReviewItem {
  date: string;
  reviews: number;
  avgTimeHours: number;
}

interface AnalyticsData {
  reviewMetrics?: {
    dailyReviewData?: DailyReviewItem[];
  };
}

export function ReviewVelocityChart() {
  const { data: analytics, isLoading, error } = useAnalytics<AnalyticsData>();

  const data: ChartData[] = (analytics?.reviewMetrics?.dailyReviewData ?? []).map((item) => {
    // Parse date as UTC to avoid timezone shifts
    const utcDate = new Date(item.date + 'T00:00:00Z');
    return {
      name: utcDate.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      reviews: item.reviews,
      avgTime: Math.round(item.avgTimeHours),
    };
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 animate-pulse"></div>
        </CardHeader>
        <CardContent>
          <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center text-red-600 dark:text-red-400">
            Error loading review velocity chart: {error}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Review Velocity Trend</CardTitle>
        <CardDescription>
          Daily review count and average response time over the past week
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 -ml-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="name" 
                className="text-sm text-muted-foreground"
              />
              <YAxis 
                className="text-sm text-muted-foreground"
              />
              <Tooltip
                cursor={{ fill: "transparent" }}
                contentStyle={{
                  backgroundColor: 'rgba(55,65,81,0.95)',
                  border: '1px solid rgba(75,85,99,0.9)',
                  borderRadius: '8px',
                  color: '#e5e7eb',
                }}
                labelStyle={{ color: '#e5e7eb' }}
                itemStyle={{ color: '#e5e7eb', fontSize: 13 }}
                wrapperStyle={{ boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }}
              />
              
              <Bar 
                dataKey="reviews" 
                fill="#10b981" 
                radius={4}
                name="Reviews"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}