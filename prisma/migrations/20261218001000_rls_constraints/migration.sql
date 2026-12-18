-- Add database constraints and tenant-aware composite foreign keys not expressible
-- in Prisma schema. Requires Supabase's auth schema and authenticated role.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Scope every cross-table reference to the same organization.
ALTER TABLE organization_members ADD CONSTRAINT organization_members_id_org_key UNIQUE (id, organization_id);
ALTER TABLE kitchens ADD CONSTRAINT kitchens_id_org_key UNIQUE (id, organization_id);
ALTER TABLE food_ingredients ADD CONSTRAINT food_ingredients_id_org_key UNIQUE (id, organization_id);
ALTER TABLE recipes ADD CONSTRAINT recipes_id_org_key UNIQUE (id, organization_id);
ALTER TABLE menu_plans ADD CONSTRAINT menu_plans_id_org_key UNIQUE (id, organization_id);
ALTER TABLE partners ADD CONSTRAINT partners_id_org_key UNIQUE (id, organization_id);
ALTER TABLE purchase_orders ADD CONSTRAINT purchase_orders_id_org_key UNIQUE (id, organization_id);
ALTER TABLE purchase_order_items ADD CONSTRAINT purchase_order_items_id_org_key UNIQUE (id, organization_id);
ALTER TABLE goods_receipts ADD CONSTRAINT goods_receipts_id_org_key UNIQUE (id, organization_id);
ALTER TABLE supplier_invoices ADD CONSTRAINT supplier_invoices_id_org_key UNIQUE (id, organization_id);

ALTER TABLE recipes ADD CONSTRAINT recipes_creator_org_fk FOREIGN KEY (created_by, organization_id) REFERENCES organization_members(id, organization_id) ON DELETE SET NULL;
ALTER TABLE recipe_ingredients ADD COLUMN organization_id uuid NOT NULL;
ALTER TABLE recipe_ingredients ADD CONSTRAINT recipe_ingredients_recipe_org_fk FOREIGN KEY (recipe_id, organization_id) REFERENCES recipes(id, organization_id) ON DELETE CASCADE;
ALTER TABLE recipe_ingredients ADD CONSTRAINT recipe_ingredients_ingredient_org_fk FOREIGN KEY (ingredient_id, organization_id) REFERENCES food_ingredients(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE menu_plans ADD CONSTRAINT menu_plans_kitchen_org_fk FOREIGN KEY (kitchen_id, organization_id) REFERENCES kitchens(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE menu_plans ADD CONSTRAINT menu_plans_creator_org_fk FOREIGN KEY (created_by, organization_id) REFERENCES organization_members(id, organization_id) ON DELETE SET NULL;
ALTER TABLE menu_plan_items ADD COLUMN organization_id uuid NOT NULL;
ALTER TABLE menu_plan_items ADD CONSTRAINT menu_items_plan_org_fk FOREIGN KEY (menu_plan_id, organization_id) REFERENCES menu_plans(id, organization_id) ON DELETE CASCADE;
ALTER TABLE menu_plan_items ADD CONSTRAINT menu_items_recipe_org_fk FOREIGN KEY (recipe_id, organization_id) REFERENCES recipes(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE partners ADD CONSTRAINT partners_id_org_key UNIQUE (id, organization_id);
ALTER TABLE purchase_orders ADD CONSTRAINT purchase_orders_kitchen_org_fk FOREIGN KEY (kitchen_id, organization_id) REFERENCES kitchens(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE purchase_orders ADD CONSTRAINT purchase_orders_partner_org_fk FOREIGN KEY (partner_id, organization_id) REFERENCES partners(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE purchase_orders ADD CONSTRAINT purchase_orders_menu_plan_org_fk FOREIGN KEY (menu_plan_id, organization_id) REFERENCES menu_plans(id, organization_id) ON DELETE SET NULL;
ALTER TABLE purchase_orders ADD CONSTRAINT purchase_orders_creator_org_fk FOREIGN KEY (created_by, organization_id) REFERENCES organization_members(id, organization_id) ON DELETE SET NULL;
ALTER TABLE purchase_order_items ADD COLUMN organization_id uuid NOT NULL;
ALTER TABLE purchase_order_items ADD CONSTRAINT po_items_order_org_fk FOREIGN KEY (purchase_order_id, organization_id) REFERENCES purchase_orders(id, organization_id) ON DELETE CASCADE;
ALTER TABLE purchase_order_items ADD CONSTRAINT po_items_ingredient_org_fk FOREIGN KEY (ingredient_id, organization_id) REFERENCES food_ingredients(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE goods_receipts ADD CONSTRAINT goods_receipts_kitchen_org_fk FOREIGN KEY (kitchen_id, organization_id) REFERENCES kitchens(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE goods_receipts ADD CONSTRAINT goods_receipts_po_org_fk FOREIGN KEY (purchase_order_id, organization_id) REFERENCES purchase_orders(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE goods_receipts ADD CONSTRAINT goods_receipts_receiver_org_fk FOREIGN KEY (received_by, organization_id) REFERENCES organization_members(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE goods_receipt_items ADD COLUMN organization_id uuid NOT NULL;
ALTER TABLE goods_receipt_items ADD CONSTRAINT receipt_items_receipt_org_fk FOREIGN KEY (goods_receipt_id, organization_id) REFERENCES goods_receipts(id, organization_id) ON DELETE CASCADE;
ALTER TABLE goods_receipt_items ADD CONSTRAINT receipt_items_po_item_org_fk FOREIGN KEY (purchase_order_item_id, organization_id) REFERENCES purchase_order_items(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE goods_receipt_items ADD CONSTRAINT receipt_items_quantity_check CHECK (accepted_quantity + rejected_quantity <= received_quantity);
ALTER TABLE supplier_invoices ADD CONSTRAINT invoices_partner_org_fk FOREIGN KEY (partner_id, organization_id) REFERENCES partners(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE supplier_invoices ADD CONSTRAINT invoices_po_org_fk FOREIGN KEY (purchase_order_id, organization_id) REFERENCES purchase_orders(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE supplier_invoices ADD CONSTRAINT invoices_creator_org_fk FOREIGN KEY (created_by, organization_id) REFERENCES organization_members(id, organization_id) ON DELETE SET NULL;
ALTER TABLE supplier_invoice_items ADD COLUMN organization_id uuid NOT NULL;
ALTER TABLE supplier_invoice_items ADD CONSTRAINT invoice_items_invoice_org_fk FOREIGN KEY (supplier_invoice_id, organization_id) REFERENCES supplier_invoices(id, organization_id) ON DELETE CASCADE;
ALTER TABLE supplier_invoice_items ADD CONSTRAINT invoice_items_po_item_org_fk FOREIGN KEY (purchase_order_item_id, organization_id) REFERENCES purchase_order_items(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE payments ADD CONSTRAINT payments_invoice_org_fk FOREIGN KEY (supplier_invoice_id, organization_id) REFERENCES supplier_invoices(id, organization_id) ON DELETE RESTRICT;
ALTER TABLE payments ADD CONSTRAINT payments_recorder_org_fk FOREIGN KEY (recorded_by, organization_id) REFERENCES organization_members(id, organization_id) ON DELETE SET NULL;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_actor_org_fk FOREIGN KEY (actor_member_id, organization_id) REFERENCES organization_members(id, organization_id) ON DELETE SET NULL;

CREATE SCHEMA IF NOT EXISTS private;
CREATE FUNCTION private.current_user_is_org_member(target_org uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members m
    WHERE m.organization_id = target_org
      AND m.auth_user_id = (SELECT auth.uid())
      AND m.status = 'ACTIVE'
  );
$$;
REVOKE ALL ON FUNCTION private.current_user_is_org_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.current_user_is_org_member(uuid) TO authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['organizations','organization_members','kitchens','food_ingredients','recipes','recipe_ingredients','menu_plans','menu_plan_items','partners','purchase_orders','purchase_order_items','goods_receipts','goods_receipt_items','supplier_invoices','supplier_invoice_items','payments','audit_events'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_select ON public.%I FOR SELECT TO authenticated USING (private.current_user_is_org_member(organization_id))', t);
    EXECUTE format('CREATE POLICY tenant_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (private.current_user_is_org_member(organization_id))', t);
    EXECUTE format('CREATE POLICY tenant_update ON public.%I FOR UPDATE TO authenticated USING (private.current_user_is_org_member(organization_id)) WITH CHECK (private.current_user_is_org_member(organization_id))', t);
    EXECUTE format('CREATE POLICY tenant_delete ON public.%I FOR DELETE TO authenticated USING (private.current_user_is_org_member(organization_id))', t);
  END LOOP;
END $$;

DROP POLICY tenant_select ON public.food_ingredients;
DROP POLICY tenant_insert ON public.food_ingredients;
DROP POLICY tenant_update ON public.food_ingredients;
DROP POLICY tenant_delete ON public.food_ingredients;
CREATE POLICY ingredients_select ON public.food_ingredients FOR SELECT TO authenticated USING (organization_id IS NULL OR private.current_user_is_org_member(organization_id));
CREATE POLICY ingredients_insert ON public.food_ingredients FOR INSERT TO authenticated WITH CHECK (organization_id IS NOT NULL AND private.current_user_is_org_member(organization_id));
CREATE POLICY ingredients_update ON public.food_ingredients FOR UPDATE TO authenticated USING (organization_id IS NOT NULL AND private.current_user_is_org_member(organization_id)) WITH CHECK (organization_id IS NOT NULL AND private.current_user_is_org_member(organization_id));
CREATE POLICY ingredients_delete ON public.food_ingredients FOR DELETE TO authenticated USING (organization_id IS NOT NULL AND private.current_user_is_org_member(organization_id));
