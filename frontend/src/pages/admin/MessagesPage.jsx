import { useOutletContext } from "react-router-dom";
import ChatInbox from "../../components/chat/ChatInbox.jsx";

const AdminMessagesPage = () => {
  const { business } = useOutletContext();

  return (
    <ChatInbox
      scope="business"
      businessId={business.id}
      title="Mensajes"
      description={`Conversaciones de ${business.name}.`}
    />
  );
};

export default AdminMessagesPage;
