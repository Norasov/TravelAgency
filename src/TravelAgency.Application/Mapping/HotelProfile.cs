using AutoMapper;
using TravelAgency.Application.Features.Hotels;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class HotelProfile : Profile
{
    public HotelProfile()
    {
        // Параметр проекции en (ФТ-14.2).
        var en = false;

        CreateMap<CreateHotelDto, Hotel>(MemberList.Source);
        CreateMap<UpdateHotelDto, Hotel>(MemberList.Source);
        CreateMap<Hotel, HotelListItemDto>()
            .ForMember(d => d.Name, o => o.MapFrom(s => en && s.NameEn != null ? s.NameEn : s.Name))
            .ForMember(d => d.DestinationName, o => o.MapFrom(s =>
                en && s.Destination!.NameEn != null ? s.Destination.NameEn : s.Destination!.Name));
        CreateMap<Hotel, HotelDto>()
            .ForMember(d => d.Name, o => o.MapFrom(s => en && s.NameEn != null ? s.NameEn : s.Name))
            .ForMember(d => d.Description, o => o.MapFrom(s => en && s.DescriptionEn != null ? s.DescriptionEn : s.Description))
            .ForMember(d => d.DestinationName, o => o.MapFrom(s =>
                en && s.Destination!.NameEn != null ? s.Destination.NameEn : s.Destination!.Name))
            .ForMember(d => d.CountryName, o => o.MapFrom(s =>
                en && s.Destination!.Country!.NameEn != null ? s.Destination.Country.NameEn : s.Destination!.Country!.Name));
    }
}
