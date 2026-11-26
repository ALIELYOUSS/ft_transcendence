
export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export interface Participant {
  id: string;
  username: string;
  isOnline: boolean;
}

export interface Chat {
  id: string;
  title: string;
  isActive: boolean;
  participants: Participant[];
  messages: Message[];
  lastMessage: string;
  time: string;
  unread: number;
}

export const CHATBOT_ID = "wemeet-assistant";

export const MOCK_CURRENT_USER_ID =
  "3ebb6bdf-6d78-4064-be8e-b1360d9225ac";

export const conversations: Chat[] = [
  {
    id: "e7cf7433-3c7c-4451-b14f-d2237e3c8688",
    title: "Weekend Football",
    isActive: true,
    participants: [
      {
        id: MOCK_CURRENT_USER_ID,
        username: "chatbot_test",
        isOnline: true,
      },
      {
        id: "bd3c7d54-b3fb-41a3-8dc0-e0e6aff46d70",
        username: "chatbot_test_2",
        isOnline: true,
      },
    ],
    messages: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        chatId: "e7cf7433-3c7c-4451-b14f-d2237e3c8688",
        senderId: "bd3c7d54-b3fb-41a3-8dc0-e0e6aff46d70",
        content: "Hey everyone! Are we still playing Saturday?",
        createdAt: "2026-11-19T10:30:00.000Z",
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        chatId: "e7cf7433-3c7c-4451-b14f-d2237e3c8688",
        senderId: MOCK_CURRENT_USER_ID,
        content: "Yes! Looking forward to it.",
        createdAt: "2026-11-19T10:42:00.000Z",
      },
      {
        id: "33333333-3333-4333-8333-333333333333",
        chatId: "e7cf7433-3c7c-4451-b14f-d2237e3c8688",
        senderId: "bd3c7d54-b3fb-41a3-8dc0-e0e6aff46d70",
        content: "Perfect! See you all there.",
        createdAt: "2026-11-19T10:45:00.000Z",
      },
    ],
    lastMessage: "Perfect! See you all there.",
    time: "10:45",
    unread: 2,
  },
  {
    id: "b2a4c6d8-1234-4567-8901-abcdef123456",
    title: "Coffee & Conversations",
    isActive: true,
    participants: [
      {
        id: MOCK_CURRENT_USER_ID,
        username: "chatbot_test",
        isOnline: true,
      },
      { id: "user-3", username: "Emma", isOnline: true },
      { id: "user-4", username: "Adam", isOnline: false },
    ],
    messages: [
      {
        id: "44444444-4444-4444-8444-444444444444",
        chatId: "b2a4c6d8-1234-4567-8901-abcdef123456",
        senderId: "user-3",
        content: "Hey! Is everyone free for coffee tomorrow?",
        createdAt: "2026-11-18T14:00:00.000Z",
      },
      {
        id: "55555555-5555-4555-8555-555555555555",
        chatId: "b2a4c6d8-1234-4567-8901-abcdef123456",
        senderId: MOCK_CURRENT_USER_ID,
        content: "Sounds great! Count me in.",
        createdAt: "2026-11-18T14:15:00.000Z",
      },
    ],
    lastMessage: "Sounds great! Count me in.",
    time: "Yesterday",
    unread: 0,
  },
  {
    id: "c3b5d7e9-2345-4678-9012-bcdef1234567",
    title: "Photography Walk",
    isActive: false,
    participants: [
      {
        id: MOCK_CURRENT_USER_ID,
        username: "chatbot_test",
        isOnline: true,
      },
      { id: "user-5", username: "Lina", isOnline: false },
      { id: "user-6", username: "Omar", isOnline: true },
    ],
    messages: [
      {
        id: "66666666-6666-4666-8666-666666666666",
        chatId: "c3b5d7e9-2345-4678-9012-bcdef1234567",
        senderId: "user-5",
        content: "The photos from our walk turned out amazing!",
        createdAt: "2026-11-16T15:00:00.000Z",
      },
      {
        id: "77777777-7777-4777-8777-777777777777",
        chatId: "c3b5d7e9-2345-4678-9012-bcdef1234567",
        senderId: MOCK_CURRENT_USER_ID,
        content: "The meetup was great! We should do it again.",
        createdAt: "2026-11-16T15:20:00.000Z",
      },
    ],
    lastMessage: "The meetup was great!",
    time: "Monday",
    unread: 0,
  },
];


