import { ChristmasStyles } from "./components/ChristmasEvent";
import { BrowserRouter } from "react-router-dom";
import "./styles";
import { AuthGate } from "./app/index";

function App() {
  return (
    <BrowserRouter>
      <ChristmasStyles />
      <AuthGate />
    </BrowserRouter>
  );
}

export default App;
