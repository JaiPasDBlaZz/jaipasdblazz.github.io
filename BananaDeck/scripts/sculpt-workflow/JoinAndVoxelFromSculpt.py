import bpy
import numpy as np
from bpy_extras import view3d_utils

# Safety floor for the voxel size (in the active object's local units).
MIN_VOXEL_SIZE = 0.002


def average_edge_length(obj, to_space):
    """Average edge length of a mesh object, measured in the given space."""
    mesh = obj.data
    if not mesh.edges:
        return None
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", co)
    co.shape = (-1, 3)
    mat = np.array(to_space @ obj.matrix_world)
    co = co @ mat[:3, :3].T + mat[:3, 3]
    idx = np.empty(len(mesh.edges) * 2, dtype=np.int32)
    mesh.edges.foreach_get("vertices", idx)
    idx.shape = (-1, 2)
    return float(np.linalg.norm(co[idx[:, 0]] - co[idx[:, 1]], axis=1).mean())


def find_view3d(context, x, y):
    """Return (area, region, rv3d) of the 3D viewport under the mouse."""
    for area in context.window.screen.areas:
        if area.type != 'VIEW_3D':
            continue
        for region in area.regions:
            if (region.type == 'WINDOW'
                    and region.x <= x < region.x + region.width
                    and region.y <= y < region.y + region.height):
                return area, region, area.spaces.active.region_3d
    return None, None, None


class OBJECT_OT_join_pick_voxel_remesh(bpy.types.Operator):
    """Click another object: join it into the active one, then voxel remesh"""
    bl_idname = "object.join_pick_voxel_remesh"
    bl_label = "Join Picked Object and Voxel Remesh"
    bl_options = {'REGISTER', 'UNDO'}

    @classmethod
    def poll(cls, context):
        obj = context.active_object
        return obj is not None and obj.type == 'MESH'

    def invoke(self, context, event):
        context.workspace.status_text_set(
            "Click the object to join   |   Esc / Right click: cancel")
        context.window.cursor_modal_set('EYEDROPPER')
        context.window_manager.modal_handler_add(self)
        return {'RUNNING_MODAL'}

    def finish(self, context):
        context.workspace.status_text_set(None)
        context.window.cursor_modal_restore()

    def modal(self, context, event):
        if event.type in {'ESC', 'RIGHTMOUSE'}:
            self.finish(context)
            return {'CANCELLED'}

        if event.type == 'LEFTMOUSE' and event.value == 'PRESS':
            target, area, region = self.pick(context, event)
            if target is None:
                self.report({'WARNING'}, "No other mesh object under the cursor")
                return {'RUNNING_MODAL'}
            self.finish(context)
            with context.temp_override(area=area, region=region):
                self.join_and_remesh(context, target)
            return {'FINISHED'}

        # Let viewport navigation through while picking.
        return {'PASS_THROUGH'}

    def pick(self, context, event):
        area, region, rv3d = find_view3d(context, event.mouse_x, event.mouse_y)
        if area is None:
            return None, None, None
        coord = (event.mouse_x - region.x, event.mouse_y - region.y)
        origin = view3d_utils.region_2d_to_origin_3d(region, rv3d, coord)
        direction = view3d_utils.region_2d_to_vector_3d(region, rv3d, coord)
        depsgraph = context.evaluated_depsgraph_get()
        hit, _loc, _nor, _idx, obj, _mat = context.scene.ray_cast(
            depsgraph, origin, direction)
        if not hit or obj is None:
            return None, None, None
        obj = obj.original
        if obj.type != 'MESH' or obj == context.active_object:
            return None, None, None
        return obj, area, region

    def join_and_remesh(self, context, target):
        active = context.active_object
        was_sculpt = context.mode == 'SCULPT'

        # Object mode flushes the sculpt data and is required to join.
        bpy.ops.object.mode_set(mode='OBJECT')

        # Measure both meshes in the active object's local space, because
        # the voxel size is expressed in that space after the join.
        to_local = active.matrix_world.inverted()
        lengths = [l for l in (average_edge_length(active, to_local),
                               average_edge_length(target, to_local)) if l]
        voxel_size = max(min(lengths), MIN_VOXEL_SIZE) if lengths else None

        for obj in context.view_layer.objects:
            obj.select_set(False)
        active.select_set(True)
        target.select_set(True)
        context.view_layer.objects.active = active
        bpy.ops.object.join()

        if voxel_size is not None:
            active.data.remesh_voxel_size = voxel_size
        bpy.ops.object.voxel_remesh()

        if was_sculpt:
            bpy.ops.object.mode_set(mode='SCULPT')
        self.report({'INFO'}, f"Joined and remeshed, voxel size {voxel_size:.4f}")


def register():
    existing = getattr(bpy.types, "OBJECT_OT_join_pick_voxel_remesh", None)
    if existing is not None:
        bpy.utils.unregister_class(existing)
    bpy.utils.register_class(OBJECT_OT_join_pick_voxel_remesh)


if __name__ == "__main__":
    register()
    bpy.ops.object.join_pick_voxel_remesh('INVOKE_DEFAULT')
