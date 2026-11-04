import ChatInbox from "../components/chat/ChatInbox.jsx";

const MessagesPage = () => (
  <div className="min-h-screen bg-ate-bg-page px-4 pt-2 pb-10">
    <ChatInbox
      scope="client"
      title="Mensajes"
      description="Conversaciones de tus pedidos y solicitudes."
    />
  </div>
);

export default MessagesPage;
