import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import LoadingSpinner from "../Pages/Custom/LoadingSpinner";

const Menus = lazy(() => import("../Pages/Menu/Menus"));
const AddMenu = lazy(() => import("../Components/Menu/Menus/AddMenu"));
const EditMenu = lazy(() => import("../Components/Menu/Menus/EditMenu"));
const ItemCategory = lazy(() => import("../Pages/Menu/ItemCategory"));
const AddItemCategory = lazy(() => import("../Components/Menu/ItemCategory/AddItemCategory"));
const EditItemCategory = lazy(() => import("../Components/Menu/ItemCategory/EditItemCategory"));
const Item = lazy(() => import("../Pages/Menu/Item"));
const AddItem = lazy(() => import("../Components/Menu/Item/AddItem"));
const EditItem = lazy(() => import("../Components/Menu/Item/EditItem"));
const DealsBundles = lazy(() => import("../Pages/Menu/DealsBundles"));
const AddDealsBundles = lazy(() => import("../Components/Menu/DealsBundles/AddDealsBundles"));
const EditDealsBundles = lazy(() => import("../Components/Menu/DealsBundles/EditDealsBundles"));
const AddOn = lazy(() => import("../Pages/Menu/AddOns"));
const AddAddon = lazy(() => import("../Components/Menu/AddOns/AddAddons"));
const EditAddon = lazy(() => import("../Components/Menu/AddOns/EditAddons"));
const PageNotFound = lazy(() => import("../Pages/Partials/PageNotFound"));

const MenuRouter = () => {
    return (
        <Suspense fallback={<LoadingSpinner type="page" />}>
            <Routes>
                <Route path="Menus" element={<Menus />} />
                <Route path="AddMenu" element={<AddMenu />} />
                <Route path="EditMenu/:id" element={<EditMenu />} />
                <Route path="ItemCategory" element={<ItemCategory />} />
                <Route path="AddItemCategory" element={<AddItemCategory />} />
                <Route path="EditItemCategory/:id" element={<EditItemCategory />} />
                <Route path="Item" element={<Item />} />
                <Route path="AddItem" element={<AddItem />} />
                <Route path="EditItem/:id" element={<EditItem />} />
                <Route path="DealsBundles" element={<DealsBundles />} />
                <Route path="AddDealsBundles" element={<AddDealsBundles />} />
                <Route path="EditDealsBundles/:id" element={<EditDealsBundles />} />
                <Route path="AddOns" element={<AddOn />} />
                <Route path="AddAddon" element={<AddAddon />} />
                <Route path="EditAddon/:id" element={<EditAddon />} />
                <Route path="*" element={<PageNotFound />} />
            </Routes>
        </Suspense>
    );
};

export default MenuRouter;