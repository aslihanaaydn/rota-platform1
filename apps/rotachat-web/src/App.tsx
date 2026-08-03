import React from "react";

// scss
import "./assets/scss/theme.scss";

//Route
import Routes from "./routes";

const App = () => {
  document.title = "RotaChat";

  return <Routes />;
};

export default App;
