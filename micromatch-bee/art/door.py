"""Renders the blue door: painted boards in evening light. Usage:
blender -b -P door.py -- OUT.png WIDTH HEIGHT SAMPLES"""
import bpy, math, random, sys
out, width, height, samples = sys.argv[sys.argv.index("--") + 1:]
width, height = int(width), int(height)
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for device in prefs.devices:
    device.use = True
scene.cycles.device = "GPU"
scene.cycles.samples = int(samples)
scene.cycles.use_denoising = True
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x, scene.render.resolution_y = width, height
scene.render.filepath = out

W = 10.0
H = W * height / width


def paint(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    n, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    info = n.new("ShaderNodeObjectInfo")
    stretch = n.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (9, 9, .55)
    link(coord.outputs["Object"], stretch.inputs["Vector"])
    offset = n.new("ShaderNodeCombineXYZ")
    scale = n.new("ShaderNodeMath"); scale.operation = "MULTIPLY"; scale.inputs[1].default_value = 40
    link(info.outputs["Random"], scale.inputs[0]); link(scale.outputs[0], offset.inputs["Z"])
    link(offset.outputs[0], stretch.inputs["Location"])
    grain = n.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 3.2; grain.inputs["Detail"].default_value = 9; grain.inputs["Distortion"].default_value = .6
    link(stretch.outputs[0], grain.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .3, .72
    ramp.color_ramp.elements[0].color = (.012, .062, .2, 1)
    ramp.color_ramp.elements[1].color = (.022, .115, .33, 1)
    link(grain.outputs["Fac"], ramp.inputs["Fac"])
    tint = n.new("ShaderNodeHueSaturation")
    value = n.new("ShaderNodeMapRange"); value.inputs["To Min"].default_value = .8; value.inputs["To Max"].default_value = 1.15
    link(info.outputs["Random"], value.inputs["Value"]); link(value.outputs[0], tint.inputs["Value"])
    link(ramp.outputs[0], tint.inputs["Color"]); link(tint.outputs[0], bsdf.inputs["Base Color"])
    rough = n.new("ShaderNodeMapRange"); rough.inputs["To Min"].default_value = .28; rough.inputs["To Max"].default_value = .55
    link(grain.outputs["Fac"], rough.inputs["Value"]); link(rough.outputs[0], bsdf.inputs["Roughness"])
    bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = .32; bump.inputs["Distance"].default_value = .03
    link(grain.outputs["Fac"], bump.inputs["Height"]); link(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


blue = paint("Blue paint")
x = -W / 2 - .4
while x < W / 2 + .4:
    w = random.uniform(1.0, 1.32)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x + w / 2, random.uniform(-.012, .012), 0))
    board = bpy.context.object
    board.scale = (w - .035, .3, H + 1)
    board.rotation_euler.z = random.uniform(-.006, .006)
    bpy.ops.object.transform_apply(scale=True, location=False, rotation=False)
    bevel = board.modifiers.new("Bevel", "BEVEL"); bevel.width = .045; bevel.segments = 4
    bpy.ops.object.shade_smooth()
    board.data.materials.append(blue)
    for z in (H * .36, -H * .36):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.05, location=(x + w / 2 + random.uniform(-.05, .05), -.145, z))
        nail = bpy.context.object; nail.scale.y = .45
        bpy.ops.object.shade_smooth(); nail.data.materials.append(blue)
    x += w

# The groove between boards is dark, not open sky.
back = bpy.data.materials.new("Groove")
back.use_nodes = True
back.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.004, .014, .05, 1)
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, .02, 0), rotation=(math.pi / 2, 0, 0))
bpy.context.object.data.materials.append(back)

bpy.ops.object.light_add(type="AREA", location=(-6.5, -5.5, 6))
lamp = bpy.context.object
lamp.data.energy, lamp.data.size, lamp.data.color = 900, 1.6, (1, .8, .55)
lamp.rotation_euler = (math.radians(58), 0, math.radians(-46))
world = bpy.data.worlds.new("Dusk"); scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (.32, .42, .72, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = .7
bpy.ops.object.camera_add(location=(0, -12, 0), rotation=(math.pi / 2, 0, 0))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = W if width >= height else H
bpy.ops.render.render(write_still=True)
