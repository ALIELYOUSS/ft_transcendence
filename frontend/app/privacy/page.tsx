import { LegalPage } from "@/components/legal/legal-page";

// Keep this page true to the code: when a feature starts collecting or sharing
// new data (a cookie, a third-party service, a new kind of content), update it here.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="This policy explains what WeMeet collects, why, who else receives it, and the choices you have. WeMeet is a student project built at 1337 (42 network) for ft_transcendence."
      sections={[
        {
          title: "Information we collect",
          paragraphs: [
            "Account: your username, email address and password. The password is never stored as typed: only a salted bcrypt hash is kept. If you sign in with Google, we receive your Google account ID, email address and display name.",
            "Profile and activity: your bio, avatar, interests and privacy settings; the posts, images, blogs, comments and likes you publish; your friends, friend requests and the people you block; the notifications you receive.",
            "Slots: the title, category, time and the place name and map coordinates you choose when you create a Slot, and the Slots you join. When a Slot has a group chat, the messages and files sent in it are stored for its members.",
            "Security: if you turn on two-factor authentication, we store its secret key and a hashed copy of your recovery codes. We also process your IP address to limit repeated login attempts and keep technical logs to run the service securely.",
            "XO games between Slot members are kept only in the server's memory while they last and are never saved.",
          ],
        },
        {
          title: "Cookies",
          paragraphs: [
            "WeMeet only uses cookies that are needed to sign you in. They are httpOnly (scripts in the page cannot read them) and sent over HTTPS only: accessToken (your session, 15 minutes), refreshToken (keeps you signed in, 7 days), twoFactorLoginToken (between your password and your 2FA code, 5 minutes) and oauthState (protects Google sign-in, 10 minutes).",
            "We do not use advertising, analytics or tracking cookies.",
          ],
        },
        {
          title: "Services that receive data",
          paragraphs: [
            "Google sign-in: if you choose it, Google confirms your identity and shares the account details listed above.",
            "Google Gemini (AI): when you publish a post, its image is sent to Gemini to generate a description and tags. Messages you write to the WeMeet assistant are sent to Gemini to produce its answers. To suggest Slots, your interests and the titles of open Slots are sent to Gemini. Do not share sensitive personal information with the assistant.",
            "We do not sell your personal information and do not share it with anyone else, except when required by law.",
          ],
        },
        {
          title: "Who can see your information",
          paragraphs: [
            "In Settings, you choose who can see your profile (everyone, friends only, or nobody) and whether others can see when you are online. People you block cannot see your content, and you cannot see theirs.",
            "Slots are visible to other WeMeet members so they can join them, including the place you chose. Group chat messages are visible only to the members of that Slot.",
          ],
        },
        {
          title: "How we protect it",
          paragraphs: [
            "All connections use HTTPS. Passwords and recovery codes are hashed, sessions can be ended by signing out, and you can add two-factor authentication to your account in Settings.",
          ],
        },
        {
          title: "Your choices and retention",
          paragraphs: [
            "You can view and edit your profile, interests and privacy settings at any time in Settings, and delete your posts, blogs, likes, friendships and Slots yourself.",
            "You can ask us to delete your account. Deleting an account removes your profile and, with it, your posts, blogs, comments, likes, friendships, Slot bookings, messages and notifications. We keep information only as long as your account exists, or as long as needed for security and legal reasons.",
          ],
        },
      ]}
    />
  );
}
