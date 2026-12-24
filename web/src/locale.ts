import { createContext, useContext } from "react";
import type { Locale } from "./api";

export const LocaleContext = createContext<Locale>("pt-BR");
export const useLocale = () => useContext(LocaleContext);
