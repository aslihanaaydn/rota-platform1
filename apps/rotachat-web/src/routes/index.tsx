import React, { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import Loader from "../components/Loader";

import { publicRoutes, privateRoutes } from "./allRoutes";

const DefaultLayout = lazy(() => import("../layouts/Default/index"));
const NonAuthLayout = lazy(() => import("../layouts/NonAuth/index"));
const AuthProtected = lazy(() =>
  import("./AuthProtected").then(module => ({
    default: module.AuthProtected,
  })),
);

const Index = (props: any) => {
  return (
    <React.Fragment>
      <Routes>
        <Route>
          {publicRoutes.map((route: any, idx: number) => (
            <Route
              path={route.path}
              element={
                <Suspense fallback={<Loader />}>
                  {route.plain ? (
                    <route.Component />
                  ) : (
                    <NonAuthLayout>
                      <route.Component />
                    </NonAuthLayout>
                  )}
                </Suspense>
              }
              key={idx}
            />
          ))}
        </Route>

        <Route>
          {privateRoutes.map((route, idx) => (
            <Route
              path={route.path}
              element={
                <Suspense fallback={<Loader />}>
                  <AuthProtected>
                    <DefaultLayout>
                      <route.Component />
                    </DefaultLayout>
                  </AuthProtected>
                </Suspense>
              }
              key={idx}
              // exact={true}
            />
          ))}
        </Route>
      </Routes>
    </React.Fragment>
  );
};

export default Index;
