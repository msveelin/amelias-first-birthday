from django import forms
from django.contrib import admin

from apps.gallery.images import BadPhoto, process

from .models import Memory


class MemoryForm(forms.ModelForm):
    """
    The admin's form, with an upload box that is not the model's field.

    The model's `photo` holds what we decided to keep: re-encoded, turned the
    right way up, stripped of the EXIF a phone attached, and saved under a
    random name. A form bound straight to it would write whatever file was
    chosen, skipping all of that — and the photo most likely to carry the
    family's home address in its metadata is the one of the baby.

    So the field here is an ordinary upload, and `save_model` below puts it
    through the same pipeline a guest's photograph goes through.
    """

    upload = forms.ImageField(
        required=False,
        label="Photo",
        help_text=(
            "Replaces the current photo. It is resized, turned the right way up, "
            "and stripped of its camera metadata before it is stored."
        ),
    )

    class Meta:
        model = Memory
        fields = (
            "age_label_en",
            "age_label_sw",
            "happened_on",
            "title_en",
            "title_sw",
            "caption_en",
            "caption_sw",
            "published",
        )

    def clean_upload(self):
        upload = self.cleaned_data.get("upload")
        if not upload:
            return None
        try:
            return process(upload)
        except BadPhoto as refusal:
            raise forms.ValidationError(f"That file cannot be used as a photo ({refusal}).") from None


@admin.register(Memory)
class MemoryAdmin(admin.ModelAdmin):
    """Where the family writes the timeline (FR-W5, screen W3)."""

    form = MemoryForm
    list_display = ("happened_on", "age_label_en", "title_en", "has_photo", "published")
    list_filter = ("published",)
    ordering = ("happened_on",)
    readonly_fields = ("preview", "created_at")

    @admin.display(boolean=True, description="Photo")
    def has_photo(self, memory: Memory) -> bool:
        return bool(memory.photo)

    @admin.display(description="Current photo")
    def preview(self, memory: Memory) -> str:
        from django.utils.html import format_html

        if not memory.thumbnail:
            return "—"
        return format_html('<img src="{}" style="max-height:160px;border-radius:12px">', memory.thumbnail.url)

    def save_model(self, request, memory, form, change):
        processed = form.cleaned_data.get("upload")
        if processed:
            # The old pair goes, or every edit leaves a copy in media/.
            memory.original.delete(save=False)
            memory.photo.delete(save=False)
            memory.thumbnail.delete(save=False)
            memory.original.save(processed.original.name, processed.original, save=False)
            memory.photo.save(processed.display.name, processed.display, save=False)
            memory.thumbnail.save(processed.thumb.name, processed.thumb, save=False)
            memory.width = processed.width
            memory.height = processed.height
        super().save_model(request, memory, form, change)
