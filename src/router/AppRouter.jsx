import { Routes, Route } from 'react-router-dom';
import Layout from '../layout/Layout';
import Home from '../pages/Home';
import Recipes from '../pages/Recipes';
import RecipeDetail from '../pages/RecipeDetail';
import SelectRecipeForPlanning from '../pages/SelectRecipeForPlanning';
import Planning from '../pages/Planning';
import AddRecipe from '../pages/AddRecipe';
import Ingredients from '../pages/Ingredients';
import AddIngredient from '../pages/AddIngredient';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Settings from '../pages/Settings';
import Legal from '../pages/Legal';
import Contact from '../pages/Contact';
import Pantry from '../pages/Pantry';
import SharedList from '../pages/SharedList';

const AppRouter = () => {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="recettes" element={<Recipes />} />
        <Route path="recettes/:id" element={<RecipeDetail />} />
        <Route path="recettes/:id/modifier" element={<AddRecipe />} />
        <Route path="selectionner-recette" element={<SelectRecipeForPlanning />} />
        <Route path="planification" element={<Planning />} />
        <Route path="ajouter-recette" element={<AddRecipe />} />
        <Route path="ingredients" element={<Ingredients />} />
        <Route path="garde-manger" element={<Pantry />} />
        <Route path="liste/:token" element={<SharedList />} />
        <Route path="ajouter-ingredient" element={<AddIngredient />} />
        <Route path="parametres" element={<Settings />} />
        <Route path="connexion" element={<Login />} />
        <Route path="inscription" element={<Register />} />
        <Route path="mentions-legales" element={<Legal />} />
        <Route path="confidentialite" element={<Legal />} />
        <Route path="conditions" element={<Legal />} />
        <Route path="contact" element={<Contact />} />
      </Route>
    </Routes>
  );
};

export default AppRouter;
