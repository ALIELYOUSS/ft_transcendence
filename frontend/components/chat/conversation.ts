
export interface Chat {
  id: string;
  title: string;
  isActive: boolean;
  participants: {
    id: string;
    username: string;
  }[];
  lastMessage: string;
  time: string;
  unread: number;
}

export const conversations: Chat[] = [
  {
    id: "e7cf7433-3c7c-4451-b14f-d2237e3c8688",
    title: "Weekend Football",
    isActive: true,
    participants: [
      {
        id: "3ebb6bdf-6d78-4064-be8e-b1360d9225ac",
        username: "chatbot_test",
      },
      {
        id: "bd3c7d54-b3fb-41a3-8dc0-e0e6aff46d70",
        username: "chatbot_test_2",
      },
    ],
    lastMessage: "Are we still meeting on Saturday?",
    time: "10:42",
    unread: 2,
  },
  {
    id: "b2a4c6d8-1234-4567-8901-abcdef123456",
    title: "Coffee & Conversations",
    isActive: true,
    participants: [
      { id: "user-3", username: "Emma" },
      { id: "user-4", username: "Adam" },
    ],
    lastMessage: "Looking forward to meeting everyone!",
    time: "Yesterday",
    unread: 0,
  },
  {
    id: "c3b5d7e9-2345-4678-9012-bcdef1234567",
    title: "Photography Walk",
    isActive: false,
    participants: [
      { id: "user-5", username: "Lina" },
      { id: "user-6", username: "Omar" },
    ],
    lastMessage: "The meetup was great!",
    time: "Monday",
    unread: 0,
  },
];
