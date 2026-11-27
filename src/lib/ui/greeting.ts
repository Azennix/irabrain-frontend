export function getFirstName(
  fullName: string | null | undefined
): string {
  if (!fullName?.trim()) {
    return "there";
  }

  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return "there";
  }

  // Handle names such as "A. Aneesh" or "CH Aneesh".
  if (
    parts.length > 1 &&
    parts[0].replace(/\./g, "").length <= 3 &&
    /^[A-Za-z.]+$/.test(parts[0])
  ) {
    return parts[parts.length - 1];
  }

  return parts[0];
}

type TimePeriod =
  | "earlyMorning"
  | "morning"
  | "afternoon"
  | "evening"
  | "night"
  | "lateNight";

interface GreetingContext {
  hour: number;
  period: TimePeriod;
}

interface GreetingOption {
  message: (name: string) => string;
}

function getTimeContext(date: Date): GreetingContext {
  const hour = date.getHours();

  let period: TimePeriod;

  if (hour >= 5 && hour < 7) {
    period = "earlyMorning";
  } else if (hour >= 7 && hour < 12) {
    period = "morning";
  } else if (hour >= 12 && hour < 17) {
    period = "afternoon";
  } else if (hour >= 17 && hour < 20) {
    period = "evening";
  } else if (hour >= 20 && hour < 23) {
    period = "night";
  } else {
    period = "lateNight";
  }

  return { hour, period };
}

const GREETINGS: Record<TimePeriod, GreetingOption[]> = {
  earlyMorning: [
    { message: (name) => `Good morning, ${name}.` },
    { message: (name) => `A new day, ${name}.` },
    { message: (name) => `Let's begin, ${name}.` },
    { message: (name) => `Ready to build, ${name}?` },
  ],

  morning: [
    { message: (name) => `Good morning, ${name}.` },
    { message: (name) => `What's the plan, ${name}?` },
    { message: (name) => `Let's make it happen, ${name}.` },
    { message: (name) => `Ready when you are, ${name}.` },
    { message: (name) => `What are we building, ${name}?` },
  ],

  afternoon: [
    { message: (name) => `Good afternoon, ${name}.` },
    { message: (name) => `What's next, ${name}?` },
    { message: (name) => `Let's keep moving, ${name}.` },
    { message: (name) => `What can I help you solve, ${name}?` },
  ],

  evening: [
    { message: (name) => `Good evening, ${name}.` },
    { message: (name) => `What's on your mind, ${name}?` },
    { message: (name) => `Let's figure it out, ${name}.` },
    { message: (name) => `What's next for you, ${name}?` },
  ],

  night: [
    { message: (name) => `Good evening, ${name}.` },
    { message: (name) => `What are we exploring, ${name}?` },
    { message: (name) => `I'm here, ${name}. What's on your mind?` },
    { message: (name) => `Let's think it through, ${name}.` },
  ],

  lateNight: [
    { message: (name) => `Still awake, ${name}?` },
    { message: (name) => `What's on your mind, ${name}?` },
    { message: (name) => `An idea keeping you up, ${name}?` },
    { message: (name) => `I'm here, ${name}.` },
  ],
};

function getDailyIndex(
  name: string,
  period: TimePeriod,
  count: number,
  date: Date
): number {
  // Use the user's local calendar date.
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const key = `${year}-${month}-${day}-${name}-${period}`;

  let hash = 0;

  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }

  return (hash >>> 0) % count;
}

export function getGreeting(
  fullName: string | null | undefined,
  date: Date = new Date()
): string {
  const name = getFirstName(fullName);
  const { period } = getTimeContext(date);

  const options = GREETINGS[period];

  const index = getDailyIndex(
    name,
    period,
    options.length,
    date
  );

  return options[index].message(name);
}