"""Pinhole projection and annotation shared by landmark photo comparisons."""
import numpy as np
from PIL import ImageDraw


def project_points(vertices, params, width, height):
    x, y, z, yaw, pitch, fov = params
    forward = np.array([np.cos(pitch) * np.cos(yaw), np.sin(pitch), np.cos(pitch) * np.sin(yaw)])
    right = np.array([-np.sin(yaw), 0., np.cos(yaw)])
    up = np.cross(right, forward)
    relative = vertices - np.array([x, y, z])
    depth = relative @ forward
    focal = height / (2 * np.tan(np.radians(fov / 2)))
    pixels = np.column_stack([width / 2 + focal * (relative @ right) / depth,
                              height / 2 - focal * (relative @ up) / depth])
    return pixels, forward


def overlay(photo, points, output):
    draw = ImageDraw.Draw(photo)
    for i, point in enumerate(points, 1):
        px, py = point["photoPx"]
        mx, my = point["modelPx"]
        color = "#79e6ff" if point["fitted"] else "#ffdf60"
        draw.line((px, py, mx, my), fill=color, width=2)
        draw.ellipse((px - 5, py - 5, px + 5, py + 5), outline=color, width=2)
        draw.line((mx - 5, my, mx + 5, my), fill="#fff", width=2)
        draw.line((mx, my - 5, mx, my + 5), fill="#fff", width=2)
        draw.text((px + 10, py - 8), str(i), fill=color, stroke_width=2, stroke_fill="#121417")
    photo.save(output)
