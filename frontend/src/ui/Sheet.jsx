import Dialog from "./Dialog.jsx";

const Sheet = (props) => (
  <Dialog
    {...props}
    variant="sheet"
    panelClassName={`rounded-t-ate-lg ${props.panelClassName || ""}`}
  />
);

export default Sheet;
