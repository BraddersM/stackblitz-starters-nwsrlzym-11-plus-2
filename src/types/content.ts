export type Subject = "maths" | "vr" | "nvr";
export type Level = "beginner" | "intermediate" | "advanced" | "legendary";
export type AnswerType = "mcq" | "numeric" | "text";

export type Question = {
  id: string;
  subSkill: string;
  prompt: string;
  answerType: AnswerType;
  choices?: string[];
  correctAnswer: string; // keep as string even for numeric
  hints?: string[]; // usually 3 hints
  solutionSteps?: string[]; // used in training/practice
};

export type WorkedExample = {
  title: string;
  prompt: string;
  steps: string[];
  answer: string;
};

export type TopicPack = {
  subject: Subject;
  topicId: string;
  topicTitle: string;
  level: Level;
  intro: {
    whatYouWillLearn: string[];
    keyRule: string;
  };
  workedExamples: WorkedExample[];
  practice: Question[]; // with hints + steps
  test: Question[]; // no hints shown in UI
};